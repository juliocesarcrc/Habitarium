import { drawIVs } from "./individualValues.js";
import { randomInt, randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { PoolClient } from "pg";
import { z } from "zod";
import { rarities } from "../../shared/src/protocol.js";
import {
	authenticate,
	digest,
	pool,
	Refusal,
	transaction,
} from "./accounts.js";
import { historicalSpecies, SPECIES, rules, type Species } from "./catalog.js";
import { drawAffinities } from "./affinities.js";
import { housing, individual } from "./creatures.js";
import type { Player } from "./game.js";
import { navigation } from "./navigation.js";

const login = z.strictObject({
	username: z
		.string()
		.trim()
		.toLowerCase()
		.regex(/^[a-z0-9_]{3,32}$/),
	password: z.string().min(12).max(128),
});
const fields = {
	id: z.uuid(),
	colony: z.uuid(),
	reason: z.string().trim().min(3).max(250),
};
const speciesIds = Object.keys(SPECIES) as Species[];
const action = z.discriminatedUnion("kind", [
	z.strictObject({
		...fields,
		kind: z.literal("seals"),
		quantity: z.int().min(1).max(10000),
	}),
	z.strictObject({
		...fields,
		kind: z.enum(["egg", "creature"]),
		quantity: z.int().min(1).max(20),
		species: z.enum(speciesIds),
	}),
	z.strictObject({
		...fields,
		kind: z.literal("suspend"),
		hours: z.int().min(1).max(8760),
	}),
	z.strictObject({ ...fields, kind: z.enum(["ban", "restore"]) }),
]);
const search = z.strictObject({
	query: z.string().trim().max(40),
	page: z.int().min(0).max(1000000),
	colony: z.uuid().optional(),
});
const catalog = speciesIds
	.map((id) => ({
		id,
		name: SPECIES[id].name,
		rarity: SPECIES[id].rarity,
		role: rules.fixedRoles[id],
	}))
	.sort(
		(a, b) =>
			rarities.indexOf(a.rarity) - rarities.indexOf(b.rarity) ||
			a.name.localeCompare(b.name, "pt-BR"),
	);
class Failure extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}
const status = `CASE WHEN a.banned THEN 'Banida' WHEN a.suspended_until>clock_timestamp()
 THEN 'Suspensa' ELSE 'Ativa' END`;
async function dashboard(
	db: PoolClient,
	username: string,
	expiresAt: Date,
	filter: z.infer<typeof search>,
) {
	const totals = (
		await db.query(`SELECT count(*)::int AS accounts,
		count(*) FILTER (WHERE banned)::int AS banned,
		count(*) FILTER (WHERE suspended_until>clock_timestamp())::int AS suspended,
		(SELECT count(*)::int FROM seal_discrepancies) AS discrepancies,
		(SELECT count(*)::int FROM player_reports) AS reports FROM accounts`)
	).rows[0];
	const rows = (
		await db.query(
			`SELECT c.id,c.name,a.username,${status} AS status,
		a.suspended_until, ad.account_id IS NOT NULL AS admin,
		c.state->'level' AS level,c.state #> '{exchange,seals}' AS seals,
		jsonb_array_length(c.state->'creatures') AS creatures,
		coalesce(jsonb_array_length(c.state->'eggs'),0) AS eggs,
		coalesce(jsonb_array_length(c.state->'nests'),0) AS nests,
		c.state->'buildings' AS buildings,
		(SELECT count(*)::int FROM player_reports WHERE target=c.id) AS reports
		FROM colonies c JOIN accounts a ON a.id=c.account_id LEFT JOIN administrators ad ON ad.account_id=a.id
		WHERE strpos(lower(a.username),lower($1))>0 OR strpos(lower(c.name),lower($1))>0 OR c.id::text=$1
		ORDER BY a.username LIMIT 21 OFFSET $2`,
			[filter.query, filter.page * 20],
		)
	).rows;
	const colonies = rows.slice(0, 20).map(({ buildings, ...row }) => ({
		...row,
		capacity: housing(buildings),
	}));
	const selected = colonies.find((c) => c.id === filter.colony) ?? colonies[0];
	const history = selected
		? (
				await db.query(
					`SELECT a.username,e.kind,e.quantity,e.species,e.reason,e.details,e.created_at
		FROM admin_events e JOIN accounts a ON e.actor=a.id WHERE e.colony_id=$1
		ORDER BY e.created_at DESC LIMIT 30`,
					[selected.id],
				)
			).rows
		: [];
	const reports = selected
		? (
				await db.query(
					`SELECT c.name,r.reason,r.message_text,r.created_at FROM player_reports r
		JOIN colonies c ON c.id=r.reporter WHERE r.target=$1 ORDER BY r.created_at DESC LIMIT 20`,
					[selected.id],
				)
			).rows
		: [];
	const ledger = selected
		? (
				await db.query(
					`SELECT kind,delta,reference,created_at FROM seal_ledger
		WHERE colony_id=$1 ORDER BY created_at DESC LIMIT 30`,
					[selected.id],
				)
			).rows
		: [];
	return {
		username,
		expiresAt,
		totals,
		colonies,
		more: rows.length > 20,
		selected: selected?.id,
		catalog,
		history: history.map(row => ({ ...row, species: historicalSpecies.get(row.species) ?? row.species })),
		reports,
		ledger,
	};
}

async function administer(
	db: PoolClient,
	actor: string,
	cmd: z.infer<typeof action>,
) {
	const account = (
		await db.query(
			`SELECT a.id, ${status} AS status, a.suspended_until,
		EXISTS(SELECT FROM administrators WHERE account_id=a.id) AS admin
		FROM accounts a JOIN colonies c ON c.account_id=a.id WHERE c.id=$1 FOR UPDATE OF a`,
			[cmd.colony],
		)
	).rows[0];
	if (!account) throw new Failure(404, "Colônia não encontrada.");
	const moderation =
		cmd.kind === "ban" || cmd.kind === "restore" || cmd.kind === "suspend";
	if (moderation && account.admin)
		throw new Failure(403, "Contas administrativas são protegidas.");
	if (moderation) {
		if (
			(cmd.kind === "restore" && account.status === "Ativa") ||
			(cmd.kind !== "restore" && account.status === "Banida") ||
			(cmd.kind === "suspend" && account.status === "Suspensa")
		)
			throw new Failure(409, "A situação da conta mudou. Atualize a página.");
		if (cmd.kind !== "restore")
			await db.query(
				"UPDATE sessions SET revoked_at=clock_timestamp() WHERE account_id=$1 AND revoked_at IS NULL",
				[account.id],
			);
	}
	const row = (
		await db.query(
			"SELECT state,clock_timestamp() AS instant FROM colonies WHERE id=$1 FOR UPDATE",
			[cmd.colony],
		)
	).rows[0];
	const state = row.state as Omit<Player, "id" | "name" | "resources">;
	const now = row.instant.getTime();
	const details: Record<string, unknown> = {};
	if (moderation) {
		const until =
			cmd.kind === "suspend" ? new Date(now + cmd.hours * 3600000) : null;
		Object.assign(details, {
			previous: account.status,
			previousUntil: account.suspended_until,
			until,
		});
		await db.query(
			"UPDATE accounts SET banned=$2,suspended_until=$3 WHERE id=$1",
			[account.id, cmd.kind === "ban", until],
		);
	} else if (cmd.kind === "seals") {
		const before = state.exchange.seals;
		if (
			!Number.isSafeInteger(before) ||
			!Number.isSafeInteger(before + cmd.quantity)
		)
			throw new Failure(409, "Confira o saldo da carteira.");
		state.exchange.seals += cmd.quantity;
		Object.assign(details, { before, after: state.exchange.seals });
	} else if (cmd.kind === "egg" || cmd.kind === "creature") {
		state.eggs ??= [];
		const vacancies =
			housing(state.buildings) -
			state.creatures.length -
			state.eggs.length -
			(state.nests?.length ?? 0);
		if (vacancies < cmd.quantity)
			throw new Failure(409, "Vagas insuficientes na colônia.");
		const species = cmd.species;
		const rarity = SPECIES[species].rarity;
		const position = navigation({ ...state, id: cmd.colony }).spawn(
			rules.spawn,
		);
		if (cmd.kind === "creature" && !position)
			throw new Failure(409, "Não há terreno livre.");
		const ids = [];
		for (let i = 0; i < cmd.quantity; i++) {
			const id = randomUUID();
			ids.push(id);
			const { affinities, affinityMutation } = drawAffinities(
				rarity,
				randomInt,
			);
			const ivs = drawIVs(randomInt);
			const origin = {
				version: rules.version,
				parents: [] as [],
				cost: {},
				mutations: [],
				affinityMutation,
				commandId: 0,
				createdAt: now,
			};
			if (cmd.kind === "egg")
				state.eggs.push({
					...origin,
					id,
					species,
					rarity,
					genes: [...SPECIES[species].genes],
					ivs,
					affinities,
					readyAt: null,
				});
			else if (position)
				state.creatures.push({
					...individual(
						species,
						state.creatures.length,
						id,
						undefined,
						affinities,
						ivs,
					),
					position,
					origin: { ...origin, method: "admin", bornAt: now },
				});
		}
		details.ids = ids;
	}
	const event = await db.query(
		`INSERT INTO admin_events(id,actor,colony_id,kind,quantity,species,reason,details)
		VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING`,
		[
			cmd.id,
			actor,
			cmd.colony,
			cmd.kind,
			"quantity" in cmd ? cmd.quantity : 1,
			"species" in cmd ? cmd.species : null,
			cmd.reason,
			details,
		],
	);
	if (!event.rowCount)
		throw new Failure(409, "Ação já registrada. Consulte o histórico.");
	if (cmd.kind === "seals")
		await db.query(
			"INSERT INTO seal_ledger(colony_id,kind,reference,delta) VALUES($1,'admin',$2,$3)",
			[cmd.colony, cmd.id, cmd.quantity],
		);
	if (!moderation)
		await db.query(
			"UPDATE colonies SET state=$2, revision=revision+1, updated_at=clock_timestamp() WHERE id=$1",
			[cmd.colony, state],
		);
	return { ok: true };
}

export function adminHost(req: IncomingMessage) {
	const { localPort, remoteAddress, localAddress } = req.socket;
	const suffix = localPort === 80 ? "" : `:${localPort}`;
	return (
		remoteAddress === "127.0.0.1" &&
		localAddress === "127.0.0.1" &&
		["127.0.0.1", "localhost"].some(
			(host) => req.headers.host === host + suffix,
		)
	);
}
export async function adminApi(req: IncomingMessage, res: ServerResponse) {
	function reply(status: number, data: unknown) {
		res
			.writeHead(status, {
				"Content-Type": "application/json; charset=utf-8",
				"Cache-Control": "no-store",
			})
			.end(JSON.stringify(data));
	}
	try {
		if (!pool) throw new Failure(503, "O painel exige PostgreSQL.");
		const secure = "encrypted" in req.socket && req.socket.encrypted === true;
		if (
			req.method !== "POST" ||
			req.headers.origin !== `${secure ? "https" : "http"}://${req.headers.host}` ||
			req.headers["content-type"] !== "application/json"
		)
			throw new Failure(403, "Origem inválida.");
		let body = "";
		req.setEncoding("utf8");
		for await (const part of req) {
			body += part;
			if (body.length > 4096) throw new Failure(413, "Pedido muito grande.");
		}
		const data = JSON.parse(body);
		const cookie = `; Path=/admin; HttpOnly; SameSite=Strict${secure ? "; Secure" : ""}`;
		// Cookies are shared across ports on the same host.
		const cookieName = process.env.MINIMUN_STAGE === "docker"
			? "minimun_docker_admin"
			: process.env.MINIMUN_STAGE ? "minimun_homolog_admin" : "minimun_admin";
		if (req.url === "/admin/login") {
			const credentials = login.parse(data);
			const token = await authenticate(
				"login",
				credentials.username,
				credentials.password,
				"admin-local",
				true,
			);
			res.setHeader(
				"Set-Cookie",
				`${cookieName}=${token}${cookie}; Max-Age=1800`,
			);
			return reply(200, { ok: true });
		}
		const token = req.headers.cookie?.match(
			new RegExp(`(?:^|;\\s*)${cookieName}=([\\da-f]{64})(?:;|$)`),
		)?.[1];
		if (!token) throw new Failure(401, "Entre com uma conta administrativa.");
		const result = await transaction(async (db) => {
			const session = (
				await db.query(
					`SELECT a.id,a.username,s.expires_at FROM admin_sessions s
				JOIN administrators ad ON ad.account_id=s.account_id JOIN accounts a ON a.id=ad.account_id
				WHERE s.token_hash=$1 AND s.expires_at>clock_timestamp() AND NOT a.banned
				AND (a.suspended_until IS NULL OR a.suspended_until<=clock_timestamp()) FOR SHARE OF s,ad`,
					[digest(token)],
				)
			).rows[0];
			if (!session)
				throw new Failure(401, "Sessão encerrada. Entre novamente.");
			if (req.url === "/admin/logout") {
				await db.query("DELETE FROM admin_sessions WHERE token_hash=$1", [
					digest(token),
				]);
				res.setHeader("Set-Cookie", `${cookieName}=${cookie}; Max-Age=0`);
				return { ok: true };
			}
			if (req.url === "/admin/data")
				return dashboard(
					db,
					session.username,
					session.expires_at,
					search.parse(data),
				);
			if (req.url === "/admin/action")
				return administer(db, session.id, action.parse(data));
			throw new Failure(404, "Rota desconhecida.");
		});
		reply(200, result);
	} catch (error) {
		if (error instanceof Failure)
			return reply(error.status, { error: error.message });
		if (error instanceof Refusal)
			return error.message === "RATE_LIMIT"
				? reply(429, { error: "Aguarde um minuto antes de tentar de novo." })
				: reply(401, {
						error: "Credenciais inválidas ou acesso não autorizado.",
					});
		if (error instanceof SyntaxError || error instanceof z.ZodError)
			return reply(400, { error: "Confira os campos informados." });
		console.error("admin_operation_error", (error as { code?: string }).code);
		reply(503, {
			error: "Operação indisponível. Confira o histórico antes de repetir.",
		});
	}
}
