import { eggMarket } from "./config/reproduction.config.js";
import { dailyMission, weeklyMission } from "./config/progression.config.js";
import { restoreExchange, exchangeEggs, expireListings, legacyListingMs } from "./eggExchange.js";
import { emptySocial, changeSocial, notify } from "./social.js";
import type { SocialCommand, Deal } from "../../shared/src/protocol.js";
import { createMine, generateLandscape, sources } from "./world.js";
import { initialCombat } from "./combat.js";
import { initialProgress } from "./progression.js";
import { initialAdventure } from "./exploration.js";
import { navigation } from "./navigation.js";
import { restoreCreatures } from "./creatures.js";
import {
	createHash,
	randomBytes,
	randomUUID,
	scrypt,
	timingSafeEqual,
} from "node:crypto";
import { Pool, type PoolClient } from "pg";
import { act, cycleMs, newPlayer, settle, type Player } from "./game.js";
import { motionMs, type Action } from "../../shared/src/protocol.js";

export const pool = process.env.DATABASE_URL
	? new Pool({
			connectionString: process.env.DATABASE_URL,
			connectionTimeoutMillis: 4000,
		})
	: undefined;
pool?.on("error", () => console.error("database_connection_error"));
export class Refusal extends Error {}
export async function transaction<T>(fn: (db: PoolClient) => Promise<T>) {
	if (!pool) throw Error("Database unavailable");
	const db = await pool.connect();
	try {
		await db.query("BEGIN");
		const result = await fn(db);
		await db.query("COMMIT");
		return result;
	} catch (error) {
		await db.query("ROLLBACK");
		throw error;
	} finally {
		db.release();
	}
}
function derive(password: string, salt: string) {
	return new Promise<Buffer>((resolve, reject) =>
		scrypt(
			password,
			salt,
			64,
			{ N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
			(err, key) => (err ? reject(err) : resolve(key)),
		),
	);
}
const attempts = new Map<string, number[]>();
let hashing = 0;
export function limit(key: string, max: number) {
	const now = Date.now();
	const recent = (attempts.get(key) ?? []).filter((time) => time > now - 60000);
	if (recent.length >= max) throw new Refusal("RATE_LIMIT");
	attempts.set(key, [...recent, now]);
}
setInterval(() => {
	for (const [key, times] of attempts)
		if (times[times.length - 1] < Date.now() - 60000) attempts.delete(key);
}, 60000).unref();
export function digest(token: string) {
	return createHash("sha256").update(token).digest();
}
export async function passwordHash(password: string, previous?: string) {
	if (hashing >= 2) throw new Refusal("RATE_LIMIT");
	hashing++;
	try {
		const salt = previous?.split("$")[1] ?? randomBytes(16).toString("hex");
		const hash = ["scrypt-v1", salt, (await derive(password, salt)).toString("hex")].join("$");
		if (previous && !timingSafeEqual(Buffer.from(hash), Buffer.from(previous)))
			throw new Refusal("AUTH_FAILED");
		return hash;
	} finally {
		hashing--;
	}
}
export async function authenticate(
	type: "register" | "login",
	username: string,
	password: string,
	ip: string,
	admin = false,
) {
	if (!pool) throw Error();
	limit(`ip:${ip}`, 30);
	limit(`user:${username}`, 6);
	if (hashing >= 2) throw new Refusal("RATE_LIMIT");
	hashing++;
	try {
		const account =
			type === "login"
				? (
						await pool.query(
							"SELECT id,password_hash FROM accounts WHERE username=$1",
							[username],
						)
					).rows[0]
				: undefined;
		const [, storedSalt, storedKey] = account?.password_hash.split("$") ?? [];
		const salt = storedSalt ?? randomBytes(16).toString("hex");
		const key = await derive(password, salt);
		if (type === "login") {
			const expected = Buffer.from(storedKey ?? "", "hex");
			if (
				!account ||
				expected.length !== key.length ||
				!timingSafeEqual(expected, key)
			)
				throw new Refusal("AUTH_FAILED");
		}
		return await transaction(async (db) => {
			let id = account?.id;
			if (type === "register") {
				const created = await db.query(
					"INSERT INTO accounts(username,password_hash) VALUES($1,$2) ON CONFLICT DO NOTHING RETURNING id",
					[username, ["scrypt-v1", salt, key.toString("hex")].join("$")],
				);
				if (!created.rowCount) throw new Refusal("AUTH_FAILED");
				id = created.rows[0].id;
				const {
					id: cid,
					name,
					resources,
					...state
				} = newPlayer(randomUUID(), username);
				await db.query(
					"INSERT INTO colonies(id,account_id,name,state) VALUES($1,$2,$3,$4)",
					[cid, id, name, state],
				);
				await saveResources(db, cid, resources);
			}
			// Recheck the password under lock in case a reset completed during scrypt.
			const active = await db.query(
				"SELECT id FROM accounts WHERE id=$1 AND ($2::text IS NULL OR password_hash=$2) AND NOT banned AND (suspended_until IS NULL OR suspended_until<=clock_timestamp()) FOR SHARE",
				[id, account?.password_hash ?? null],
			);
			if (!active.rowCount) throw new Refusal("AUTH_FAILED");
			const token = randomBytes(32).toString("hex");
			if (admin) {
				if (type !== "login") throw new Refusal("AUTH_FAILED");
				await db.query("DELETE FROM admin_sessions WHERE expires_at<=clock_timestamp()");
				const created = await db.query(
					"INSERT INTO admin_sessions(token_hash,account_id) SELECT $1,account_id FROM administrators WHERE account_id=$2",
					[digest(token), id],
				);
				if (!created.rowCount) throw new Refusal("AUTH_FAILED");
				return token;
			}
			await db.query(
				"INSERT INTO sessions(token_hash,account_id,expires_at) VALUES($1,$2,now()+interval '12 hours')",
				[digest(token), id],
			);
			return token;
		});
	} finally {
		hashing--;
	}
}
// Only server-validated events reach the journal. Never accept a delta from a client.
async function postSeals(
	db: PoolClient,
	colony: string,
	kind: "exploration" | "expansion" | "victory" | "daily" | "weekly" | "purchase" | "sale",
	reference: string,
	delta: number,
) {
	if (!Number.isSafeInteger(delta) || delta === 0) throw Error("Invalid seal entry");
	await db.query(
		"INSERT INTO seal_ledger(colony_id,kind,reference,delta) VALUES($1,$2,$3,$4)",
		[colony, kind, reference, delta],
	);
}

async function saveResources(
	db: PoolClient,
	id: string,
	resources: Player["resources"],
) {
	await db.query(
		`INSERT INTO inventory(colony_id,resource,quantity)
SELECT $1,key,value::int FROM jsonb_each_text($2::jsonb)
ON CONFLICT(colony_id,resource) DO UPDATE SET quantity=excluded.quantity`,
		[id, resources],
	);
}
export async function revoke(token: string) {
	if (!pool) throw Error();
	await pool.query(
		"UPDATE sessions SET revoked_at=now() WHERE token_hash=$1 AND revoked_at IS NULL",
		[digest(token)],
	);
}
export async function colony(
	token: string,
	command?: { action: Action; commandId: number },
) {
	return transaction(async (db) => {
		const row = (
			await db.query(
				`SELECT c.*,clock_timestamp() AS current_time_db FROM sessions s
JOIN colonies c ON c.account_id=s.account_id
WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
FOR UPDATE OF s,c`,
				[digest(token)],
			)
		).rows[0];
		if (!row) throw new Refusal("EXPIRED");
		const balances = await db.query(
			"SELECT resource,quantity FROM inventory WHERE colony_id=$1",
			[row.id],
		);
		if (balances.rowCount !== 5) throw Error("Incomplete inventory");
		const data = row.state;
		delete data.lastCollect; // Descartar o campo legado ao salvar.
		const player: Player = {
			social: emptySocial(),
			workPhase: 0,
			expansions: [],
			nextCommand: 1,
			eggs: [],
			nests: [],
			adventure: initialAdventure(),
			tutorial: null,
			...data,
			fishingSeed: data.fishingSeed ?? randomBytes(16).toString("hex"),
			sites: data.sites ?? sources,
			exchange: restoreExchange(data.exchange, data.combat?.cleared),
			mine:
				data.mine ??
				createMine(data.buildings, generateLandscape(row.id), data.sites),
			combat: { ...initialCombat(), ...data.combat },
			progress: { ...initialProgress(), ...data.progress },
			id: row.id,
			name: row.name,
			resources: Object.fromEntries(
				balances.rows.map((r) => [r.resource, r.quantity]),
			),
		};
		const upgraded = restoreCreatures(player.creatures);
		let legacyEgg = false;
		for (const egg of [...player.eggs, ...player.nests.map((n) => n.egg)]) {
			if (egg.role === undefined) continue;
			delete egg.role;
			legacyEgg = true;
		}
		if (upgraded) {
			const nav = navigation(player);
			for (const c of player.creatures)
				if (c.activity !== "nesting" && !(c.activity === "resting" &&
					player.buildings.some((b) => b.type === "cabana" && b.x === c.position.x && b.y === c.position.y)))
					c.position = nav.spawn(c.position) ?? c.position;
		}
		const now = row.current_time_db.getTime();
		const listingsChanged = expireListings(player.exchange, now);
		let revision: string = row.revision;
		if (command && command.commandId !== player.nextCommand)
			return {
				player,
				message: "Comando antigo ou fora de ordem. Estado atualizado.",
				stale: true,
				revision,
			};
		const action = command?.action;

		const previous = row.produced_at.getTime();
		const initialBalances = { ...player.resources };
		const initialSeals = player.exchange.seals;
		const beforeMotion = JSON.stringify(player.creatures);
		const nestCount = player.nests.length;
		const eggCount = player.eggs.length;
		const upgradeDue = player.buildings.some((b) => b.upgradeEndsAt !== undefined && b.upgradeEndsAt <= now);
		const fieldTick = player.adventure.run?.tick;
		const producedAt = settle(player, previous, now);
		let message: string | undefined;
		if (action) {
			const result = act(player, action, now);
			if (!result.ok) throw new Refusal("DENIED", { cause: result.message });
			message = result.message;
			if (player.exchange.seals !== initialSeals) {
				if (action.type === "field" && action.order === "exit" && player.adventure.receipt)
					await postSeals(db, row.id, "exploration", action.run, player.exchange.seals - initialSeals);
				else if (action.type === "battle" && player.combat.last?.won)
					await postSeals(db, row.id, "victory", action.encounter, eggMarket.firstWins[action.encounter]);
				else if (action.type === "claim" && action.goal.startsWith("refine_"))
					await postSeals(db, row.id, "daily", action.goal, dailyMission.seals);
				else if (action.type === "claim" && action.goal.startsWith("patrol_"))
					await postSeals(db, row.id, "weekly", action.goal, weeklyMission.seals);
				else if (action.type === "expand")
					await postSeals(db, row.id, "expansion", String(action.step), player.exchange.seals - initialSeals);
				else throw Error("Unexpected seal balance change");
			}
		}
		if (
			fieldTick !== player.adventure.run?.tick ||
			upgradeDue ||
			listingsChanged ||
			data.exchange?.listings === undefined ||
			(!data.mine && player.mine) ||
			nestCount !== player.nests.length ||
			eggCount !== player.eggs.length ||
			legacyEgg ||
			upgraded ||
			(producedAt !== previous &&
				(producedAt -
					previous +
					(((data.workPhase ?? 0) * motionMs) % cycleMs) >=
					cycleMs ||
					beforeMotion !== JSON.stringify(player.creatures))) ||
			action
		) {
			const { id, name, resources, ...state } = player;
			const updated = await db.query(
				`UPDATE colonies SET state=$2,revision=revision+1,updated_at=now(),
produced_at=GREATEST(produced_at,$3::timestamptz) WHERE id=$1 RETURNING revision`,
				[id, state, new Date(producedAt)],
			);
			revision = updated.rows[0].revision;
			if (
				Object.entries(initialBalances).some(
					([key, value]) => resources[key as keyof typeof resources] !== value,
				)
			)
				await saveResources(db, id, resources);
		}
		return { player, message, revision };
	});
}

// A visit must not settle production or update either colony.
export async function visitIdentity(token: string) {
	if (!pool) throw Error();
	const result = await pool.query(
		`SELECT c.id FROM sessions s JOIN colonies c ON c.account_id=s.account_id
WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()`,
		[digest(token)],
	);
	if (!result.rowCount) throw new Refusal("EXPIRED");
	return result.rows[0].id as string;
}
export async function readMap(visitorToken: string, target: string, temporaryHost?: string) {
	if (!pool) throw Error();
	const result = await pool.query(
		`SELECT c.id,c.name,c.state->'buildings' AS buildings,c.state->'mine' AS mine,c.state->'sites' AS sites,c.state->'expansions' AS expansions
FROM sessions s JOIN colonies v ON v.account_id=s.account_id
JOIN colonies c ON c.id=$2 AND c.id<>v.id
WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
AND NOT coalesce(c.state->'social'->'blocked','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('peer',v.id))
AND NOT coalesce(v.state->'social'->'blocked','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('peer',c.id))
AND (
  EXISTS (
    SELECT 1 FROM jsonb_array_elements(c.state->'social'->'links') AS host
    WHERE host @> jsonb_build_object('peer',v.id,'status','friend','allowed',true)
    AND v.state->'social'->'links' @> jsonb_build_array(jsonb_build_object(
      'id',host->>'id','peer',c.id,'status','friend','canVisit',true))
  ) OR (
    $3::bytea IS NOT NULL
    AND NOT coalesce(c.state->'social'->'links','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('peer',v.id,'status','friend'))
    AND EXISTS (SELECT 1 FROM sessions h WHERE h.account_id=c.account_id AND h.token_hash=$3
      AND h.revoked_at IS NULL AND h.expires_at>clock_timestamp())
  )
)`,
		[digest(visitorToken), target, temporaryHost ? digest(temporaryHost) : null],
	);
	if (!result.rowCount) throw new Refusal("FORBIDDEN");
	const { id, name, buildings, mine, sites, expansions } = result.rows[0];
	return {
		id,
		name,
		mine,
		sites,
		expansions: expansions ?? [],
		buildings: (buildings as Player["buildings"]).map(
			({ type, x, y, level }) => ({ type, x, y, level }),
		),
	};
}

type ColonyRow = {
	id: string;
	name: string;
	account_id: string;
	state: Omit<Player, "id" | "name" | "resources">;
};
async function pairedCommand(
	token: string,
	actor: string,
	commandId: number,
	target: string | undefined,
	apply: (
		actor: ColonyRow,
		other: ColonyRow | undefined,
		now: number,
		db: PoolClient,
	) => string | Promise<string>,
) {
	if (target === actor) throw new Refusal("INVALID");
	return transaction(async (db) => {
		const session = await db.query(
			"SELECT account_id FROM sessions WHERE token_hash=$1 AND revoked_at IS NULL AND expires_at>clock_timestamp() FOR UPDATE",
			[digest(token)],
		);
		if (!session.rowCount) throw new Refusal("EXPIRED");
		// Ordem única de bloqueio para propostas simultâneas nas duas direções.
		const { rows } = await db.query<ColonyRow>(
			"SELECT id,name,account_id,state FROM colonies WHERE id=ANY($1::uuid[]) ORDER BY id FOR UPDATE",
			[target ? [actor, target] : [actor]],
		);
		const a = rows.find((r) => r.id === actor),
			b = rows.find((r) => r.id === target);
		if (
			(target && (rows.length !== 2 || !b)) ||
			!a ||
			a.account_id !== session.rows[0].account_id
		)
			throw new Refusal("INVALID");
		if (commandId !== (a.state.nextCommand ?? 1)) return null;
		const now = (
			await db.query("SELECT clock_timestamp() AS instant")
		).rows[0].instant.getTime();
		for (const row of rows) row.state.social ??= emptySocial();
		const message = await apply(a, b, now, db);
		a.state.nextCommand = commandId + 1;
		for (const row of rows)
			await db.query(
				"UPDATE colonies SET state=$2,revision=revision+1,updated_at=now() WHERE id=$1",
				[row.id, row.state],
			);
		return message;
	});
}

// Só os campos públicos de cada anúncio saem do banco.
export async function marketPage(page: number) {
	if (!pool) throw Error();
	const limit = 12;
	const result = await pool.query(
		`SELECT c.id seller,c.name,l->>'id' listing,l->>'rarity' rarity,(l->>'price')::int price,
expiry.ms::float8 AS "expiresAt"
FROM colonies c CROSS JOIN LATERAL jsonb_array_elements(c.state->'exchange'->'listings') l
CROSS JOIN LATERAL (SELECT COALESCE((l->>'expiresAt')::bigint, (l->>'listedAt')::bigint + $3::bigint) ms) expiry
WHERE expiry.ms > extract(epoch FROM statement_timestamp()) * 1000
ORDER BY price,(l->>'listedAt')::bigint,l->>'id'
LIMIT $1 OFFSET $2`,
		[limit + 1, page * limit, legacyListingMs],
	);
	return {
		type: "market",
		page,
		more: result.rows.length > limit,
		items: result.rows.slice(0, limit),
	};
}

export function tradeEggs(
	token: string,
	actor: string,
	commandId: number,
	deal: Deal,
) {
	return pairedCommand(
		token,
		actor,
		commandId,
		deal.kind === "buy" ? deal.seller : undefined,
		async (a, b, now, db) => {
			function side(row: ColonyRow) {
				row.state.exchange = restoreExchange(
					row.state.exchange,
					row.state.combat?.cleared,
				);
				return {
					id: row.id,
					name: row.name,
					nests: row.state.nests ?? [],
					eggs: row.state.eggs ?? [],
					buildings: row.state.buildings,
					creatures: row.state.creatures,
					exchange: row.state.exchange,
				};
			}
			const buyer = side(a);
			const seller = b ? side(b) : undefined;
			const listing = deal.kind === "buy"
				? seller?.exchange.listings.find((item) => item.id === deal.listing)
				: undefined;
			const message = exchangeEggs(buyer, seller, deal, now);
			if (!message)
				throw new Refusal("DENIED", {
					cause:
						"Confira o anúncio, o saldo, as vagas e os ovos guardados. Ovos em incubação não podem ser negociados.",
				});
			if (deal.kind === "buy") {
				if (!b || !listing) throw Error("Missing sale");
				await postSeals(db, a.id, "purchase", listing.id, -listing.price);
				await postSeals(db, b.id, "sale", listing.id, listing.price - listing.fee);
			}
			if (b)
				notify(
					b.state.social,
					`Ovo vendido para ${a.name}. Confira o histórico do mercado.`,
					now,
				);
			return message;
		},
	);
}
export function socialAction(
	token: string,
	actor: string,
	commandId: number,
	command: SocialCommand,
) {
	return pairedCommand(
		token,
		actor,
		commandId,
		command.kind === "read" ? undefined : command.target,
		(a, b, now) => {
			const side = (row: ColonyRow) => ({
				id: row.id,
				name: row.name,
				social: row.state.social,
			});
			const result = changeSocial(
				side(a),
				b ? side(b) : undefined,
				command,
				now,
			);
			if (!result)
				throw new Refusal("DENIED", {
					cause:
						"Ação indisponível. Confira os convites e os limites de amizade.",
				});
			return result;
		},
	);
}

export async function rankings() {
	if (!pool) throw Error();
	return (
		await pool.query(`SELECT name,(state->>'level')::int AS level,(state->>'xp')::bigint::float8 AS xp
 FROM colonies ORDER BY level DESC,xp DESC,created_at,id LIMIT 20`)
	).rows;
}

export type ChatLine = {
	id: string;
	author: string;
	name: string;
	text: string;
	at: number;
};
export function reportPlayer(
	token: string,
	actor: string,
	target: string,
	reason: string,
	line?: ChatLine,
) {
	if (actor === target || (line && line.author !== target))
		throw new Refusal("INVALID");
	return transaction(async (db) => {
		// Serialize submissions across all sessions of this account.
		const identity = await db.query(
			`SELECT c.id FROM sessions s JOIN colonies c ON c.account_id=s.account_id
 WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp() AND c.id=$2 FOR UPDATE OF s,c`,
			[digest(token), actor],
		);
		if (!identity.rowCount) throw new Refusal("EXPIRED");
		const recent = await db.query(
			`SELECT target,message_id FROM player_reports WHERE reporter=$1 AND created_at>clock_timestamp()-interval '1 hour' LIMIT 5`,
			[actor],
		);
		if (
			recent.rows.length >= 5 ||
			(!line && recent.rows.some((r) => r.target === target && !r.message_id))
		)
			throw new Refusal("RATE_LIMIT", {
				cause: "Limite de denúncias por hora ou denúncia repetida.",
			});
		const result = await db.query(
			`INSERT INTO player_reports(reporter,target,reason,message_id,message_text,sent_at)
 SELECT $1,id,$3,$4,$5,$6 FROM colonies WHERE id=$2 ON CONFLICT DO NOTHING RETURNING id`,
			[
				actor,
				target,
				reason,
				line?.id,
				line?.text,
				line ? new Date(line.at) : null,
			],
		);
		if (!result.rowCount)
			throw new Refusal("DENIED", {
				cause: "Denúncia repetida ou jogador indisponível.",
			});
	});
}

export function communityLimit(
	actor: string,
	kind: "ranking" | "chat" | "report" | "block" | "permission",
) {
	limit(
		`${kind}:${actor}`,
		kind === "chat" ? 10 : kind === "ranking" ? 12 : 20,
	);
}

export async function contacts(actor: string, tokens: string[]) {
	if (!pool) throw Error();
	const result = await pool.query(
		`SELECT encode(s.token_hash,'hex') AS hash FROM colonies a, colonies b JOIN sessions s ON b.account_id=s.account_id
 WHERE a.id=$1 AND s.token_hash=ANY($2::bytea[]) AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()
 AND NOT coalesce(a.state->'social'->'blocked','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('peer',b.id))
 AND NOT coalesce(b.state->'social'->'blocked','[]'::jsonb) @> jsonb_build_array(jsonb_build_object('peer',a.id))`,
		[actor, tokens.map(digest)],
	);
	return new Set<string>(result.rows.map((r) => r.hash));
}
