import { spawn, execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "pg";
import { WebSocket } from "ws";
import { advance } from "../dist/server/src/work.js";
import { snapshotPlayer } from "../dist/server/src/world.js";

function freePlots(...players) {
	return players[0].terrain[0]
		.map((_, x) => ({ x, y: 0 }))
		.filter((pos) =>
			players.every(
				(p) => !p.sources.some((s) => s.x === pos.x && s.y === pos.y),
			),
		);
}
test("contas, isolamento, revogação e persistência após reinício", {
	skip: !process.env.TEST_DATABASE_URL,
	timeout: 45000,
}, async (t) => {
	const schema = `test_${randomUUID().replaceAll("-", "")}`;
	const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
	await db.connect();
	await db.query(`CREATE SCHEMA ${schema}`);
	t.after(async () => {
		await db.query(`DROP SCHEMA ${schema} CASCADE`);
		await db.end();
	});
	await db.query(`SET search_path TO ${schema}`);
	const url = new URL(process.env.TEST_DATABASE_URL);
	url.searchParams.set("options", `-c search_path=${schema},pg_catalog`);
	const env = { ...process.env, DATABASE_URL: url.href, PORT: "0" };
	execFileSync(process.execPath, ["dist/server/src/migrate.js"], { env });
	let child, address;
	async function start() {
		child = spawn(process.execPath, ["dist/server/src/server.js"], {
			env,
			stdio: ["ignore", "pipe", "inherit"],
		});
		address = String((await once(child.stdout, "data"))[0])
			.trim()
			.replace("http", "ws");
	}
	async function restartServer() {
		child.kill();
		await once(child, "exit");
		await start();
	}
	// Both connections must settle the same instant, even across a work tick.
	// Only the child server searches the private schema before pg_catalog.
	async function simultaneousResume(id, elapsed, request, left, right) {
		const namespace = (await db.query("SELECT current_schema() AS name")).rows[0].name;
		assert.ok(namespace === schema || namespace === `${schema}_restored`);
		await db.query(`
			CREATE TABLE resume_time (instant timestamptz NOT NULL);
			CREATE FUNCTION ${namespace}.clock_timestamp() RETURNS timestamptz LANGUAGE sql VOLATILE
			AS $$ SELECT instant FROM ${namespace}.resume_time $$;
		`);
		await db.query(`
			WITH frozen AS (INSERT INTO resume_time VALUES (now()) RETURNING instant)
			UPDATE colonies SET produced_at=frozen.instant-$2::interval FROM frozen WHERE id=$1
		`, [id, elapsed]);
		try {
			const replies = await Promise.all([left, right].map((send) => send(request, "welcome")));
			assert.deepEqual(replies[0].player, replies[1].player);
			return replies[0];
		} finally {
			await db.query(`DROP FUNCTION ${namespace}.clock_timestamp(); DROP TABLE ${namespace}.resume_time`);
		}
	}
	t.after(() => child?.kill());
	async function client() {
		const ws = new WebSocket(address);
		t.after(() => ws.terminate());
		const queue = [];
		let notify;
		ws.on("message", (raw) => {
			const msg = JSON.parse(String(raw));
			if (msg.type === "world" || msg.type === "notice") return;
			queue.push(msg);
			notify?.();
		});
		async function next(type) {
			if (!queue.length)
				await new Promise((resolve) => {
					notify = resolve;
				});
			const msg = queue.shift();
			if (type !== "race") assert.equal(msg.type, type, msg.code ?? msg.type);
			return msg;
		}
		assert.equal((await next("mode")).accounts, true);
		let commandId = 1;
		return async (msg, type = "error") => {
			if (!msg) return next(type);
			ws.send(
				JSON.stringify({
					v: 1,
					...(msg.type === "action" || msg.type === "social"
						? { commandId }
						: {}),
					...msg,
				}),
			);
			const reply = await next(type);
			if (type === "welcome") reply.player = (await next("state")).player;
			if (reply.code === "STALE") reply.player = (await next("state")).player;
			if (reply.player) commandId = reply.player.nextCommand;
			return reply;
		};
	}
	await start();
	const a = await client(),
		b = await client();
	const credentials = { username: "alice", password: randomUUID() };
	const register = { type: "register", ...credentials };
	const pause = { type: "action", action: { type: "assign", creature: randomUUID(), task: null } };
	assert.equal((await a(pause)).code, "JOIN_REQUIRED");
	assert.equal((await a({ ...register, password: "short" })).code, "INVALID");
	const alice = await a(register, "welcome");
	assert.equal((await b(register)).code, "AUTH_FAILED");
	const bob = await b({ ...register, username: "bob" }, "welcome");
	assert.notEqual(alice.player.id, bob.player.id);
	assert.equal((await b({ ...pause, id: alice.player.id })).code, "INVALID");
	pause.action.creature = alice.player.creatures[1].id;
	const peer = await client();
	await peer({ type: "resume", token: alice.token }, "welcome");
	const results = await Promise.all([
		a(pause, "race"),
		peer(pause, "race"),
	]);
	assert.deepEqual(results.map((r) => r.code ?? r.type).sort(), [
		"STALE",
		"state",
	]);
	for (const r of results) assert.equal(r.player.xp, 0);
	// Keep the legacy travel time in the offline delivery scenario.
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state-'sites','{mine}', $1::jsonb) WHERE id=$2",
		[JSON.stringify({ ...bob.player.mine, x: 9, y: 9 }), bob.player.id],
	);
	const [house, nest, lab, depot] = freePlots(alice.player, bob.player);
	const build = {
		type: "action",
		action: { type: "build", building: "casa", ...house },
	};
	assert.equal((await a(build, "state")).player.resources.madeira, 85);
	assert.equal((await a(build)).code, "DENIED");
	const observer = await client();
	await observer(
		{ type: "resume", token: bob.token, incremental: true },
		"welcome",
	);
	const pauseBob = { ...pause, action: { ...pause.action, creature: bob.player.creatures[1].id } };
	assert.equal((await b(pauseBob, "state")).player.creatures[1].task, null);
	const patch = await observer(null, "patch");
	assert.equal(patch.id, bob.player.id);
	assert.ok(patch.changes.creatures);
	assert.ok(!("buildings" in patch.changes));
	const synced = await observer({ type: "sync" }, "state");
	assert.equal(synced.revision, patch.revision);
	const assign = {
		type: "action",
		action: {
			type: "walk",
			creature: bob.player.creatures[0].id,
			x: 5,
			y: 9,
		},
	};
	assert.equal((await a(assign)).code, "DENIED");
	await db.query(
		"UPDATE colonies SET produced_at=now()-interval '11 seconds' WHERE id=$1",
		[bob.player.id],
	);
	const assigned = await b(assign, "state");
	assert.equal(assigned.player.creatures[0].task, "agua");
	assert.equal(assigned.player.creatures[0].cargo.resource, "madeira");
	assert.equal(assigned.player.resources.madeira, 120);
	// Force the inventory write to fail after the colony update.
	await db.query(
		"ALTER TABLE inventory ADD CONSTRAINT simulated_failure CHECK(resource <> 'madeira' OR quantity >= 80)",
	);
	assert.equal(
		(await a({ ...build, action: { ...build.action, ...nest } })).code,
		"UNAVAILABLE",
	);
	await db.query("ALTER TABLE inventory DROP CONSTRAINT simulated_failure");
	const hashes = await db.query("SELECT password_hash FROM accounts");
	assert.notEqual(hashes.rows[0].password_hash, hashes.rows[1].password_hash);
	assert.ok(
		hashes.rows.every(
			(row) => !row.password_hash.includes(credentials.password),
		),
	);
	await restartServer();
	const returned = await client();
	const again = await client();
	const reconnect = { type: "resume", token: bob.token };
	// Procedural distances and individual speed change the number of water trips.
	// Compare concurrent offline recovery with one uninterrupted simulation.
	const { rows: [savedBob] } = await db.query(
		"SELECT id, name, state FROM colonies WHERE id=$1", [bob.player.id],
	);
	const continuous = {
		...savedBob.state, id: savedBob.id, name: savedBob.name,
		resources: { ...assigned.player.resources },
	};
	advance(continuous, 31);
	const offline = await simultaneousResume(bob.player.id, "31 seconds", reconnect, returned, again);
	const affinities = assigned.player.creatures[0].affinities;
	assert.deepEqual(offline.player.creatures[0].affinities, affinities);
	assert.equal(offline.player.resources.madeira, 120 + (affinities.includes("madeira") ? 9 : 6));
	assert.equal(offline.player.creatures[0].task, "agua");
	assert.deepEqual(offline.player.resources, continuous.resources);
	assert.deepEqual(offline.player.creatures, JSON.parse(JSON.stringify(snapshotPlayer(continuous).creatures)));
	const load = offline.player.creatures[0].cargo;
	if (load) assert.equal(load.resource, "agua");
	const water = offline.player.resources.agua + (load?.amount ?? 0) - assigned.player.resources.agua;
	assert.ok(water > 0);
	assert.equal(water % (affinities.includes("agua") ? 9 : 6), 0);
	// Simula um salvamento da v0.4 no esquema temporário.
	const legacy = alice.player.creatures.map(({ id, role, species, level }) => ({
		id,
		role,
		species,
		level,
	}));
	legacy[2].role = "guerreiro";
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state-'eggs','{creatures}',$1::jsonb) WHERE id=$2",
		[JSON.stringify(legacy), alice.player.id],
	);
	const c = await client();
	const resume = { type: "resume", token: alice.token };
	const saved = await c({ ...resume, incremental: true }, "welcome");
	assert.equal(saved.player.id, alice.player.id);
	assert.deepEqual(saved.player.eggs, []);
	assert.equal(saved.player.creatures[2].role, "reprodutor");
	assert.equal(
		(
			await db.query(
				"SELECT state #>> '{creatures,2,role}' AS role FROM colonies WHERE id=$1",
				[alice.player.id],
			)
		).rows[0].role,
		"reprodutor",
	);
	assert.equal(saved.player.terrain.length, 14);
	assert.deepEqual(saved.player.terrain, alice.player.terrain);
	assert.deepEqual(saved.player.sources, alice.player.sources);
	assert.ok(saved.player.creatures.every((c) => c.position && c.genes));
	assert.deepEqual(
		Object.values(saved.player.genetics.rules.incubationMs),
		[60000, 120000, 300000, 600000, 900000],
	);
	assert.equal(saved.player.buildings.length, 2);
	assert.equal(saved.player.resources.madeira, 85);
	assert.equal((await c({ ...pause, commandId: 1 })).code, "STALE");
	await c({ type: "logout" }, "logout");
	assert.equal((await (await client())(resume)).code, "EXPIRED");
	const login = { ...credentials, type: "login" };
	const d = await client();
	assert.equal(
		(await d({ ...login, password: randomUUID() })).code,
		"AUTH_FAILED",
	);
	const logged = await d(login, "welcome");
	assert.equal(logged.player.xp, 10);
	await db.query(
		"UPDATE sessions SET created_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE token_hash=$1",
		[createHash("sha256").update(logged.token).digest()],
	);
	assert.equal((await d(pause)).code, "EXPIRED");
	const e = await client();
	for (let i = 0; i < 4; i++)
		assert.equal(
			(await e({ ...login, password: randomUUID() })).code,
			"AUTH_FAILED",
		);
	assert.equal((await e(login)).code, "RATE_LIMIT");
	child.kill();
	await once(child, "exit");
	// Logical snapshot of the game data. Session credentials must not survive restoration.
	const tables = ["accounts", "colonies", "inventory", "seal_ledger"];
	const backup = {};
	await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
	for (const table of tables) {
		backup[table] = (
			await db.query(`SELECT json_agg(t)::text AS payload FROM ${table} t`)
		).rows[0].payload;
	}
	await db.query("COMMIT");
	const restored = `${schema}_restored`;
	await db.query(`CREATE SCHEMA ${restored}`);
	try {
		url.searchParams.set("options", `-c search_path=${restored},pg_catalog`);
		env.DATABASE_URL = url.href;
		execFileSync(process.execPath, ["dist/server/src/migrate.js"], { env });
		await db.query(`SET search_path TO ${restored}`);
		await db.query("BEGIN");
		for (const table of tables)
			await db.query(
				`INSERT INTO ${table} SELECT * FROM json_populate_recordset(NULL::${table},$1)`,
				[backup[table]],
			);
		await db.query("COMMIT");
		await start();
		const restoredClient = await client();
		const recovered = await restoredClient(login, "welcome");
		assert.equal(recovered.player.id, alice.player.id);
		assert.deepEqual(recovered.player.buildings, saved.player.buildings);
		assert.equal(recovered.player.xp, 10);
		assert.equal(recovered.player.resources.cristal, 8);
		const secondAlice = await client(),
			otherBob = await client();
		const [another, other] = await Promise.all([
			secondAlice(login, "welcome"),
			otherBob({ ...login, username: "bob" }, "welcome"),
		]);
		assert.notEqual(another.token, recovered.token);
		const buy = {
			...build,
			action: { ...build.action, ...lab, building: "laboratorio" },
		};
		const [one, two, independent] = await Promise.all([
			restoredClient(buy, "race"),
			secondAlice(buy, "race"),
			otherBob(buy, "state"),
		]);
		assert.deepEqual([one, two].map((r) => r.code ?? r.type).sort(), [
			"STALE",
			"state",
		]);
		for (const response of [one, two]) {
			assert.equal(response.player.id, alice.player.id);
			assert.equal(response.player.resources.cristal, 5);
			assert.equal(response.player.xp, 20);
			assert.equal(response.player.buildings.length, 3);
		}
		assert.equal(independent.player.id, other.player.id);
		assert.equal(independent.player.buildings.length, 2);
		assert.equal(independent.player.resources.cristal, 5);
		let sync = await secondAlice({ type: "sync" }, "state");
		assert.equal(sync.player.nextCommand, one.player.nextCommand);
		assert.deepEqual(sync.player.buildings, two.player.buildings);
		const target = alice.player.id;
		const access = { type: "permission", target: bob.player.id, allow: true };
		const visit = { type: "visit", target };
		assert.equal((await otherBob(visit)).code, "FORBIDDEN");
		await restoredClient(access, "permission");
		const { map } = await otherBob(visit, "visit");
		assert.deepEqual(Object.keys(map).sort(), [
			"buildings",
			"id",
			"name",
			"sources",
			"terrain",
		]);
		assert.equal(map.id, target);
		assert.deepEqual(map.sources, alice.player.sources);
		assert.equal(map.buildings.length, 3);
		assert.equal(
			(await otherBob({ ...visit, action: buy.action })).code,
			"INVALID",
		);
		assert.equal((await otherBob({ ...buy, target })).code, "INVALID");
		await secondAlice({ ...access, allow: false }, "permission");
		assert.equal((await otherBob(visit)).code, "FORBIDDEN");
		await restoredClient(access, "permission");
		await restoredClient(
			{
				type: "action",
				action: { type: "build", building: "ninho", ...nest },
			},
			"state",
		);
		sync = await secondAlice({ type: "sync" }, "state");
		// Keep a worker available for the mining and evolution checks after fusion.
		const [first, second, breeder] = sync.player.creatures;
		const spare = { ...first, id: randomUUID(), cargo: null, task: null, activity: "idle" };
		await db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{creatures}',(state->'creatures') || $1::jsonb) WHERE id=$2",
			[JSON.stringify([spare]), target],
		);
		const fuse = {
			type: "action",
			action: { type: "fuse", consumeParents: true, first: spare.id, second: second.id },
		};
		const breed = {
			type: "action",
			action: {
				type: "breed",
				...nest,
				first: first.id,
				second: breeder.id,
			},
		};
		assert.equal((await otherBob(fuse)).code, "DENIED");
		await db.query(
			"ALTER TABLE inventory ADD CONSTRAINT rollback_genetics CHECK ((resource <> 'cristal' OR quantity>=5) AND (resource <> 'agua' OR quantity>=80))",
		);
		for (const action of [breed, fuse]) {
			assert.equal((await restoredClient(action)).code, "UNAVAILABLE");
			const unchanged = await restoredClient({ type: "sync" }, "state");
			assert.equal(unchanged.player.nextCommand, sync.player.nextCommand);
			assert.equal(unchanged.player.eggs.length, 0);
			assert.equal(unchanged.player.creatures.length, 4);
			assert.deepEqual(unchanged.player.resources, sync.player.resources);
		}
		await db.query("ALTER TABLE inventory DROP CONSTRAINT rollback_genetics");
		for (const action of [breed, fuse]) {
			const race = await Promise.all([
				restoredClient(action, "race"),
				secondAlice(action, "race"),
			]);
			assert.deepEqual(race.map((r) => r.code ?? r.type).sort(), [
				"STALE",
				"state",
			]);
			assert.deepEqual(race[0].player, race[1].player);
		}
		const pending = (await secondAlice({ type: "sync" }, "state")).player;
		assert.equal(pending.nests.length, 1);
		assert.equal(pending.eggs.length, 0);
		assert.equal(pending.creatures[1].activity, "nesting");
		await db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{nests,0,finishesAt}','1') WHERE id=$1",
			[target],
		);
		const beforeRestart = (await secondAlice({ type: "sync" }, "state")).player;
		assert.equal(beforeRestart.creatures.length, 3);
		assert.equal(beforeRestart.eggs.length, 1);
		assert.equal(beforeRestart.resources.cristal, 3);
		assert.equal(beforeRestart.resources.agua, 70);
		assert.equal(
			beforeRestart.resources.polen,
			sync.player.resources.polen - 24, // Aquafin poupa 1 de pólen na geração do ovo.
		);
		assert.ok(!("genes" in beforeRestart.eggs[0]));
		await restoredClient({ type: "logout" }, "logout");
		assert.equal((await otherBob(visit)).code, "FORBIDDEN");
		assert.equal(
			(await (await client())({ type: "resume", token: bob.token })).code,
			"EXPIRED",
		);
		child.kill();
		await once(child, "exit");
		await db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{eggs,0,readyAt}',to_jsonb((extract(epoch from clock_timestamp())*1000)::bigint-1)) WHERE id=$1",
			[target],
		);
		await start();
		const reconnectAlice = await client(),
			parallelAlice = await client();
		const restart = { type: "resume", token: another.token };
		const { player: born } = await simultaneousResume(
			target, "2 minutes", restart, reconnectAlice, parallelAlice,
		);
		assert.equal(born.eggs.length, 0);
		assert.equal(born.creatures.length, 4);
		assert.equal(born.creatures[3].id, beforeRestart.eggs[0].id);
		assert.deepEqual(born.creatures[3].origin.parents, [first.id, breeder.id]);
		assert.deepEqual(
			born.creatures[2].origin,
			beforeRestart.creatures[2].origin,
		);
		assert.equal(
			(await reconnectAlice({ ...breed, commandId: sync.player.nextCommand }))
				.code,
			"STALE",
		);
		assert.equal(
			(
				await reconnectAlice({
					...fuse,
					commandId: sync.player.nextCommand + 1,
				})
			).code,
			"STALE",
		);
		for (const action of [
			{ type: "claim", goal: "shelter" },
			{ type: "claim", goal: "lab" },
			{ type: "build", building: "deposito", ...depot },
			{ type: "levelUp", target: 2 },
			{ type: "research", project: "logistics" },
			{ type: "evolve", creature: first.id, target: 2 },
			{
				type: "battle",
				encounter: "grove",
				team: [first.id, born.creatures[2].id, breeder.id],
			},
		]) {
			if (action.type === "levelUp")
				await db.query("UPDATE inventory SET quantity=CASE WHEN resource='cristal' THEN 92 ELSE 300 END WHERE colony_id=$1", [target]);
			const request = { type: "action", action };
			const race = await Promise.all([
				reconnectAlice(request, "race"),
				parallelAlice(request, "race"),
			]);
			assert.deepEqual(race.map((r) => r.code ?? r.type).sort(), [
				"STALE",
				"state",
			], JSON.stringify({ action, message: race[0].message, balance: born.resources }));
			assert.deepEqual(race[0].player, race[1].player);
			if (action.type === "levelUp") {
				const pending = (await (await client())(restart, "welcome")).player;
				assert.equal(pending.level, 1);
				assert.ok(pending.progression.colonyUpgrade.endsAt);
				await db.query("UPDATE colonies SET state=jsonb_set(state,'{buildings,0,upgradeEndsAt}','1') WHERE id=$1", [target]);
			}
		}
		const persisted = (await (await client())(restart, "welcome")).player;
		assert.deepEqual(persisted.progress.claimed, ["shelter", "lab"]);
		assert.deepEqual(persisted.progress.research, ["logistics"]);
		assert.equal(persisted.creatures[0].level, 2);
		assert.equal(persisted.level, 2);
		assert.equal(persisted.resources.cristal, 1);
		assert.deepEqual(persisted.combat.cleared, ["grove"]);
		assert.equal(persisted.combat.last.reward, 15);
		assert.deepEqual(persisted.expedition.treasures, ["Resina lunar"]);
		const fight = {
			type: "action",
			action: {
				type: "battle",
				encounter: "grove",
				team: persisted.combat.last.team,
			},
		};
		assert.equal(
			(
				await reconnectAlice({
					...fight,
					commandId: persisted.combat.last.commandId,
				})
			).code,
			"STALE",
		);
		const practice = (await reconnectAlice(fight, "state")).player;
		assert.equal(practice.xp, persisted.xp);
		assert.equal(practice.combat.last.reward, 0);
		assert.deepEqual(practice.combat.cleared, persisted.combat.cleared);
		await db.query("UPDATE colonies SET state=state-'mine' WHERE id=$1", [
			target,
		]);
		const assignedMiner = (
			await reconnectAlice(
				{
					type: "action",
					action: { type: "assign", creature: first.id, task: "cristal" },
				},
				"state",
			)
		).player;
		assert.equal(assignedMiner.mine.stock, 5);
		assert.ok(assignedMiner.sources.some((s) => s.resource === "cristal"));
		await db.query(
			"UPDATE colonies SET produced_at=now()-interval '201 seconds' WHERE id=$1",
			[target],
		);
		const mined = (await reconnectAlice({ type: "sync" }, "state")).player;
		assert.ok(mined.resources.cristal > practice.resources.cristal);
		const resumedMiner = (await (await client())(restart, "welcome")).player;
		assert.deepEqual(resumedMiner.mine, mined.mine);
		assert.equal(resumedMiner.resources.cristal, mined.resources.cristal);
		const week = resumedMiner.progression.weekly;
		await db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{progress,patrol}',$2::jsonb) WHERE id=$1",
			[target, { week: Number(week.id.split("_")[1]), day: 0, days: week.days, wins: [], claimed: false }],
		);
		const claim = { type: "action", action: { type: "claim", goal: week.id } };
		const rewarded = (await reconnectAlice(claim, "state")).player;
		assert.equal(rewarded.exchange.seals, resumedMiner.exchange.seals + 5);
		assert.equal((await reconnectAlice(claim)).code, "DENIED");
		assert.equal((await db.query(
			"SELECT 1 FROM seal_ledger WHERE colony_id=$1 AND kind='weekly' AND reference=$2 AND delta=5",
			[target, week.id],
		)).rowCount, 1);
		await db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{progress,daily}',$2::jsonb) WHERE id=$1",
			[target, { day: Number(rewarded.progression.daily.id.split("_")[1]), refined: 29, claimed: false }],
		);
		const refined = (await reconnectAlice({ type: "action", action: { type: "refine" } }, "state")).player;
		assert.equal(refined.progression.daily.refined, 30);
		assert.equal(refined.progression.daily.completed, true);
		assert.deepEqual(refined.progression.weekly, rewarded.progression.weekly);
		const daily = { type: "action", action: { type: "claim", goal: refined.progression.daily.id } };
		const paid = (await reconnectAlice(daily, "state")).player;
		assert.equal(paid.exchange.seals, rewarded.exchange.seals + 1);
		assert.equal((await reconnectAlice(daily)).code, "DENIED");
		assert.equal((await (await client())(restart, "welcome")).player.progression.daily.claimed, true);
		assert.equal((await db.query(
			"SELECT 1 FROM seal_ledger WHERE colony_id=$1 AND kind='daily' AND reference=$2 AND delta=1",
			[target, daily.action.goal],
		)).rowCount, 1);
		await testEggTrade(client, db);
		await testFriendships(client, db, restartServer);
		await testCommunity(client, db);
		await t.test("carga e recuperação de 16 contas persistentes", async (load) => {
			await restartServer();
			await testPersistentLoad(load, client, restartServer);
		});
	} finally {
		await db.query("ROLLBACK");
		await db.query(`DROP SCHEMA ${restored} CASCADE`);
	}
});

async function testPersistentLoad(t, client, restartServer) {
	const sessions = [];
	// Registration is limited to two concurrent password hashes per server.
	for (let i = 0; i < 16; i++) {
		const send = await client();
		const username = `load${i}`;
		const { token, player } = await send({ type: "register", username, password: randomUUID() }, "welcome");
		assert.equal(player.name, username);
		sessions.push({ send, player, token });
	}
	assert.equal(new Set(sessions.map(({ player }) => player.id)).size, sessions.length);
	const times = [];
	const tasks = ["agua", "madeira", "pedra", null];
	for (let round = 0; round < tasks.length; round++) {
		await Promise.all(sessions.map(async ({ send, player }, index) => {
			const task = tasks[(round + index) % tasks.length];
			const start = performance.now();
			const { player: next } = await send({
				type: "action", action: { type: "assign", creature: player.creatures[0].id, task },
			}, "state");
			times.push(performance.now() - start);
			assert.equal(next.id, player.id);
			assert.equal(next.nextCommand, player.nextCommand + round + 1);
			assert.equal(next.creatures[0].task, task);
		}));
	}
	times.sort((a, b) => a - b);
	t.diagnostic(`${times.length} comandos persistentes, p95 local ${Math.ceil(times[Math.ceil(times.length * 0.95) - 1])} ms`);
	await restartServer();
	const sockets = await Promise.all(sessions.map(() => client()));
	await Promise.all(sessions.map(async ({ player, token }, index) => {
		const { player: saved } = await sockets[index]({ type: "resume", token }, "welcome");
		assert.equal(saved.id, player.id);
		assert.equal(saved.nextCommand, player.nextCommand + tasks.length);
		assert.equal(saved.creatures[0].id, player.creatures[0].id);
		assert.equal(saved.creatures[0].task, tasks[(tasks.length - 1 + index) % tasks.length]);
	}));
}

async function testEggTrade(client, db) {
	async function prepare(username) {
		const send = await client();
		const password = randomUUID();
		const { player: p, token } = await send(
			{ type: "register", username, password },
			"welcome",
		);
		await send(
			{
				type: "action",
				action: {
					type: "build",
					...freePlots(p)[0],
					building: username === "seller" ? "ninho" : "incubadora",
				},
			},
			"state",
		);
		const action =
			username === "seller"
				? {
						type: "breed",
						...freePlots(p)[0],
						first: p.creatures[0].id,
						second: p.creatures[2].id,
					}
				: {
						type: "battle",
						encounter: "grove",
						team: p.creatures.map((c) => c.id),
					};
		let state = (await send({ type: "action", action }, "state")).player;
		if (username === "seller") {
			await db.query(
				"UPDATE colonies SET state=jsonb_set(state,'{nests,0,finishesAt}','1') WHERE id=$1",
				[p.id],
			);
			state = (await send({ type: "sync" }, "state")).player;
		}
		return { send, token, password, p: state };
	}
	const a = await prepare("seller"),
		b = await prepare("buyer"),
		c = await prepare("buyer2");
	const egg = a.p.eggs[0];
	const offer = {
		type: "eggTrade",
		commandId: a.p.nextCommand,
		deal: { kind: "list", hours: 36, egg: egg.id, price: 2, fee: 1 },
	};
	assert.equal(
		(
			await a.send({
				...offer,
				deal: { ...offer.deal, egg: a.p.creatures[0].id },
			})
		).code,
		"DENIED",
	);
	assert.equal(
		(await a.send({ ...offer, deal: { ...offer.deal, fee: 0 } })).code,
		"DENIED",
	);
	const initial = (await a.send(offer, "state")).player;
	const expired = initial.exchange.listings[0];
	await a.send({ type: "logout" }, "logout");
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state,'{exchange,listings,0,expiresAt}','1') WHERE id=$1",
		[a.p.id],
	);
	const reader = await client();
	await reader({ type: "resume", token: b.token }, "welcome");
	assert.deepEqual((await reader({ type: "market", page: 0 }, "market")).items, []);
	assert.equal((await b.send({
		type: "eggTrade", commandId: b.p.nextCommand,
		deal: { kind: "buy", seller: a.p.id, price: 2, listing: expired.id },
	})).code, "DENIED");
	assert.equal((await db.query("SELECT 1 FROM seal_ledger WHERE reference=$1", [expired.id])).rowCount, 0);
	a.send = await client();
	const restored = (await a.send({ type: "login", username: "seller", password: a.password }, "welcome")).player;
	assert.deepEqual(restored.exchange.listings, []);
	assert.deepEqual(restored.eggs, [egg]);
	assert.equal(restored.exchange.seals, 0);
	offer.commandId = restored.nextCommand;
	const listed = (await a.send(offer, "state")).player;
	assert.equal(listed.exchange.seals, 0);
	const listing = listed.exchange.listings[0];
	assert.equal(listing.fee, 1);
	for (const forged of [1, 3, -1, 1.5, "2", null]) {
		await assert.rejects(db.query(
			"UPDATE colonies SET state=jsonb_set(state,'{exchange,seals}',$2::jsonb) WHERE id=$1",
			[b.p.id, JSON.stringify(forged)],
		));
	}
	await assert.rejects(db.query("UPDATE colonies SET state=state-'exchange' WHERE id=$1", [b.p.id]));
	await assert.rejects(db.query("UPDATE seal_ledger SET delta=1 WHERE colony_id=$1", [b.p.id]));
	await assert.rejects(db.query("DELETE FROM seal_ledger WHERE colony_id=$1", [b.p.id]));
	await assert.rejects(db.query(
		"INSERT INTO seal_ledger(colony_id,kind,reference,delta) VALUES($1,'victory','grove',2)",
		[b.p.id],
	), { code: "23514" });
	await assert.rejects(db.query(
		"INSERT INTO seal_ledger(colony_id,kind,reference,delta) VALUES($1,'weekly','patrol_0',1)",
		[b.p.id],
	), { code: "23514" });
	assert.equal(
		(
			await a.send({
				type: "action",
				action: { type: "incubate", ...freePlots(a.p)[0], egg: egg.id },
			})
		).code,
		"DENIED",
	);
	const viewer = await client();
	await viewer({ type: "resume", token: b.token }, "welcome");
	const market = await viewer({ type: "market", page: 0 }, "market");
	assert.deepEqual(market.items, [
		{
			seller: a.p.id,
			name: "seller",
			listing: listing.id,
			expiresAt: listing.listedAt + 36 * 3600000,
			rarity: egg.rarity,
			price: 2,
		},
	]);
	const buy = {
		type: "eggTrade",
		commandId: b.p.nextCommand,
		deal: { kind: "buy", seller: a.p.id, listing: listing.id, price: 2 },
	};
	assert.equal(
		(await b.send({ ...buy, deal: { ...buy.deal, fee: 0 } })).code,
		"INVALID",
	);
	assert.equal(
		(await a.send({ ...buy, commandId: listed.nextCommand })).code,
		"INVALID",
	);
	await db.query(
		"ALTER TABLE colonies ADD CONSTRAINT trade_rollback CHECK (id <> '" +
			[a.p.id, b.p.id].sort()[1] +
			"' OR jsonb_array_length(state->'exchange'->'history')=0)",
	);
	assert.equal((await b.send(buy)).code, "UNAVAILABLE");
	for (const side of [a, b]) {
		const unchanged = (await side.send({ type: "sync" }, "state")).player;
		assert.deepEqual(unchanged.eggs, side.p.eggs);
		assert.equal(unchanged.exchange.seals, side.p.exchange.seals);
		assert.equal(unchanged.exchange.history.length, 0);
	}
	assert.equal((await db.query("SELECT 1 FROM seal_ledger WHERE reference=$1", [listing.id])).rowCount, 0);
	await db.query("ALTER TABLE colonies DROP CONSTRAINT trade_rollback");
	const replies = await Promise.all([b.send(buy, "race"), c.send(buy, "race")]);
	assert.deepEqual(replies.map((r) => r.code ?? r.type).sort(), [
		"DENIED",
		"state",
	]);
	const index = replies.findIndex((r) => r.type === "state"),
		winner = [b, c][index];
	const swapped = replies[index].player;
	assert.deepEqual(swapped.eggs, [egg]);
	assert.equal(swapped.exchange.seals, 0);
	assert.equal(swapped.exchange.history[0].price, 2);
	assert.ok(!("fee" in swapped.exchange.history[0]));
	const received = (await a.send(null, "state")).player;
	assert.equal(received.eggs.length, 0);
	assert.equal(received.exchange.listings.length, 0);
	assert.equal(received.exchange.seals, 1);
	assert.equal(received.exchange.history[0].fee, 1);
	assert.deepEqual((await db.query(
		"SELECT colony_id,kind,delta::int FROM seal_ledger WHERE reference=$1 ORDER BY kind", [listing.id],
	)).rows, [
		{ colony_id: winner.p.id, kind: "purchase", delta: -2 },
		{ colony_id: a.p.id, kind: "sale", delta: 1 },
	]);
	assert.equal((await winner.send(buy)).code, "STALE");
	const back = (
		await (
			await client()
		)({ type: "resume", token: winner.token }, "welcome")
	).player;
	assert.deepEqual(back.eggs, [egg]);
	assert.equal(back.eggs[0].readyAt, null);
	const started = (
		await winner.send(
			{
				type: "action",
				action: { type: "incubate", ...freePlots(winner.p)[0], egg: egg.id },
			},
			"state",
		)
	).player;
	assert.ok(started.eggs[0].readyAt > 0);
	assert.equal(
		(await winner.send({ ...offer, commandId: started.nextCommand })).code,
		"DENIED",
	);
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state,'{eggs,0,readyAt}','1') WHERE id=$1",
		[winner.p.id],
	);
	const born = (await winner.send({ type: "sync" }, "state")).player;
	assert.equal(born.eggs.length, 0);
	assert.equal(born.creatures[3].id, egg.id);
	assert.deepEqual(born.creatures[3].origin.parents, egg.parents);
}

async function testFriendships(client, db, restart) {
	const a = await client(),
		b = await client();
	const signup = (username) => ({
		type: "register",
		username,
		password: randomUUID(),
	});
	const alice = await a(signup("luna"), "welcome");
	const bob = await b(signup("sol"), "welcome");
	const target = bob.player.id,
		owner = alice.player.id;
	const invite = { type: "social", command: { kind: "invite", target } };
	assert.equal(
		(await a({ ...invite, command: { ...invite.command, target: owner } }))
			.code,
		"INVALID",
	);
	assert.equal(
		(await a({ ...invite, command: { ...invite.command, from: target } })).code,
		"INVALID",
	);
	await db.query(
		"ALTER TABLE colonies ADD CONSTRAINT rollback_friend CHECK (id <> '" +
			[owner, target].sort()[1] +
			"' OR jsonb_array_length(state->'social'->'links')=0)",
	);
	assert.equal((await a(invite)).code, "UNAVAILABLE");
	for (const send of [a, b])
		assert.deepEqual(
			(await send({ type: "sync" }, "state")).player.social.links,
			[],
		);
	await db.query("ALTER TABLE colonies DROP CONSTRAINT rollback_friend");
	const sent = (await a(invite, "state")).player;
	const received = (await b(null, "state")).player;
	const link = sent.social.links[0].id;
	assert.equal(received.social.links[0].id, link);
	assert.equal(received.social.links[0].status, "incoming");
	assert.equal(received.social.notifications[0].read, false);
	assert.ok(!("recent" in received.social));
	assert.equal((await a({ ...invite, commandId: 1 })).code, "STALE");
	assert.equal((await a(invite)).code, "DENIED");
	const accept = {
		type: "social",
		command: { kind: "accept", target: owner, link },
	};
	assert.equal(
		(await a({ ...accept, command: { ...accept.command, target } })).code,
		"DENIED",
	);
	const both = (await b(accept, "state")).player;
	assert.equal(both.social.links[0].status, "friend");
	const sync = (await a(null, "state")).player;
	assert.equal(sync.social.links[0].status, "friend");
	const visit = { type: "visit", target: owner };
	assert.equal((await b(visit)).code, "FORBIDDEN");
	const access = { type: "social", command: { kind: "friendVisit", target, link, allow: true } };
	assert.equal((await a(access, "state")).player.social.links[0].allowed, true);
	const authorized = (await b(null, "state")).player;
	assert.equal(authorized.social.links[0].canVisit, true);
	assert.equal((await a({ type: "visit", target })).code, "FORBIDDEN");
	const map = (await b(visit, "visit")).map;
	assert.ok(!("social" in map));
	assert.deepEqual(map.terrain, sync.terrain);
	assert.deepEqual(map.sources, sync.sources);
	assert.ok(!("mine" in map));
	const read = {
		type: "social",
		command: { kind: "read", through: authorized.social.notifications[0].id },
	};
	assert.ok(
		(await b(read, "state")).player.social.notifications.every((n) => n.read),
	);
	await restart();
	const visitor = await client();
	await visitor({ type: "resume", token: bob.token }, "welcome");
	const saved = async () => (await db.query(
		"SELECT revision,produced_at,state FROM colonies WHERE id=$1", [owner],
	)).rows[0];
	const beforeVisit = await saved();
	const offline = (await visitor(visit, "visit")).map;
	assert.deepEqual(offline, map);
	assert.deepEqual(await saved(), beforeVisit);
	assert.deepEqual(Object.keys(offline).sort(), ["buildings", "id", "name", "sources", "terrain"]);
	const host = await client();
	await host({ type: "resume", token: alice.token }, "welcome");
	await host({ ...access, command: { ...access.command, allow: false } }, "state");
	assert.equal((await visitor(null, "state")).player.social.links[0].canVisit, false);
	assert.equal((await visitor(visit)).code, "FORBIDDEN");
	await host(access, "state");
	const renewed = (await visitor(null, "state")).player;
	await visitor({ ...read, command: { ...read.command, through: renewed.social.notifications[0].id } }, "state");
	const again = await client();
	const recovered = (
		await again({ type: "resume", token: bob.token }, "welcome")
	).player;
	assert.deepEqual(recovered.social.links, authorized.social.links);
	assert.ok(recovered.social.notifications.every((n) => n.read));
	const remove = { type: "social", command: { kind: "remove", target, link } };
	assert.deepEqual((await host(remove, "state")).player.social.links, []);
	for (const socket of [visitor, again]) {
		assert.deepEqual((await socket(null, "state")).player.social.links, []);
		assert.equal((await socket(visit)).code, "FORBIDDEN");
	}
}

async function testCommunity(client, db) {
	const a = await client(),
		b = await client();
	const signup = (username) => ({
		type: "register",
		username,
		password: randomUUID(),
	});
	const chat = { type: "chat", text: "  Olá, colônia!  " };
	assert.equal((await a(chat)).code, "JOIN_REQUIRED");
	const alice = await a(signup("terra"), "welcome"),
		bob = await b(signup("mar"), "welcome");
	const actor = alice.player.id,
		target = bob.player.id;
	const leaders = (await a({ type: "ranking" }, "ranking")).items;
	assert.ok(leaders.some((p) => p.name === "terra"));
	for (const [i, p] of leaders.entries()) {
		assert.deepEqual(Object.keys(p).sort(), ["level", "name", "xp"]);
		if (i)
			assert.ok(
				leaders[i - 1].level > p.level ||
					(leaders[i - 1].level === p.level && leaders[i - 1].xp >= p.xp),
			);
	}
	assert.equal((await a({ ...chat, author: target })).code, "INVALID");
	const line = (await a(chat, "chat")).line;
	assert.equal(line.author, actor);
	assert.equal(line.text, chat.text.trim());
	assert.deepEqual((await b(null, "chat")).line, line);
	const report = {
		type: "report",
		target: actor,
		reason: "spam",
		messageId: line.id,
	};
	assert.equal((await a(report)).code, "INVALID");
	assert.equal(
		(await b({ ...report, messageId: randomUUID() })).code,
		"INVALID",
	);
	const tab = await client();
	await tab({ type: "resume", token: bob.token }, "welcome");
	assert.equal((await tab(report)).code, "INVALID");
	await b(report, "reported");
	assert.equal((await b(report)).code, "DENIED");
	const reports = await db.query(
		"SELECT * FROM player_reports WHERE reporter=$1",
		[target],
	);
	assert.equal(reports.rowCount, 1);
	assert.equal(reports.rows[0].message_text, line.text);
	assert.equal(reports.rows[0].target, actor);
	await a({ type: "permission", target, allow: true }, "permission");
	const block = { type: "social", command: { kind: "block", target } };
	const updated = (await a(block, "state")).player;
	assert.equal(updated.social.blocked[0].peer, target);
	for (const socket of [b, tab]) {
		assert.deepEqual((await socket(null, "state")).player.social.blocked, []);
		assert.equal(
			(await socket({ type: "visit", target: actor })).code,
			"FORBIDDEN",
		);
	}
	assert.equal(
		(await b({ type: "permission", target: actor, allow: true })).code,
		"FORBIDDEN",
	);
	assert.equal(
		(await b({ type: "social", command: { kind: "invite", target: actor } }))
			.code,
		"DENIED",
	);
	for (let i = 0; i < 9; i++) await a(chat, "chat");
	const second = await client();
	const restored = await second(
		{ type: "resume", token: alice.token },
		"welcome",
	);
	assert.deepEqual(restored.player.social.blocked, updated.social.blocked);
	assert.equal((await second(chat)).code, "RATE_LIMIT");
	await b(chat, "chat");
	await tab(null, "chat");
	assert.equal(
		(await a({ type: "sync" }, "state")).world.players.some(
			(p) => p.id === target,
		),
		false,
	);
	await a({ type: "social", command: { kind: "unblock", target } }, "state");
	await b(null, "state");
	await b(chat, "chat");
	const delivered = (await a(null, "chat")).line;
	assert.equal(delivered.author, target);
	await second(null, "state");
	await second(null, "chat");
	const flag = { type: "report", target, reason: "ofensa" };
	await second(flag, "reported");
	assert.equal((await a(flag)).code, "RATE_LIMIT");
	await second({ ...flag, messageId: delivered.id }, "reported");
	for (let i = 0; i < 3; i++) {
		const entry = (await b(chat, "chat")).line;
		assert.equal((await second(null, "chat")).line.id, entry.id);
		await second({ ...flag, messageId: entry.id }, "reported");
	}
	const over = (await b(chat, "chat")).line;
	await second(null, "chat");
	assert.equal(
		(await second({ ...flag, messageId: over.id })).code,
		"RATE_LIMIT",
	);
	assert.equal(
		(await db.query("SELECT id FROM player_reports WHERE reporter=$1", [actor]))
			.rowCount,
		5,
	);
}
