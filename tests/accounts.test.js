import { spawn, execFileSync } from "node:child_process";
import { randomUUID, createHash } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "pg";
import { WebSocket } from "ws";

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
	url.searchParams.set("options", `-c search_path=${schema}`);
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
					...(msg.type === "action" ? { commandId } : {}),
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
	const collect = { type: "action", action: { type: "collect" } };
	assert.equal((await a(collect)).code, "JOIN_REQUIRED");
	assert.equal((await a({ ...register, password: "short" })).code, "INVALID");
	const alice = await a(register, "welcome");
	assert.equal((await b(register)).code, "AUTH_FAILED");
	const bob = await b({ ...register, username: "bob" }, "welcome");
	assert.notEqual(alice.player.id, bob.player.id);
	assert.equal((await b({ ...collect, id: alice.player.id })).code, "INVALID");
	const peer = await client();
	await peer({ type: "resume", token: alice.token }, "welcome");
	const results = await Promise.all([
		a(collect, "race"),
		peer(collect, "race"),
	]);
	assert.deepEqual(results.map((r) => r.code ?? r.type).sort(), [
		"STALE",
		"state",
	]);
	for (const r of results) assert.equal(r.player.xp, 2);
	const build = {
		type: "action",
		action: { type: "build", building: "casa", x: 1, y: 1 },
	};
	assert.equal((await a(build, "state")).player.resources.madeira, 97);
	assert.equal((await a(build)).code, "DENIED");
	const observer = await client();
	await observer(
		{ type: "resume", token: bob.token, incremental: true },
		"welcome",
	);
	assert.equal((await b(collect, "state")).player.resources.madeira, 132);
	const patch = await observer(null, "patch");
	assert.equal(patch.id, bob.player.id);
	assert.equal(patch.changes.resources.madeira, 132);
	assert.ok(!("buildings" in patch.changes));
	const synced = await observer({ type: "sync" }, "state");
	assert.equal(synced.revision, patch.revision);
	const assign = {
		type: "action",
		action: {
			type: "assign",
			creature: bob.player.creatures[0].id,
			task: "agua",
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
	assert.equal(assigned.player.resources.madeira, 132);
	// Force the inventory write to fail after the colony update.
	await db.query(
		"ALTER TABLE inventory ADD CONSTRAINT simulated_failure CHECK(resource <> 'madeira' OR quantity >= 90)",
	);
	assert.equal(
		(await a({ ...build, action: { ...build.action, x: 2 } })).code,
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
	child.kill();
	await once(child, "exit");
	await start();
	await db.query(
		"UPDATE colonies SET produced_at=now()-interval '31 seconds' WHERE id=$1",
		[bob.player.id],
	);
	const returned = await client();
	const again = await client();
	const reconnect = { type: "resume", token: bob.token };
	const [offline, parallel] = await Promise.all([
		returned(reconnect, "welcome"),
		again(reconnect, "welcome"),
	]);
	assert.equal(offline.player.resources.madeira, 138);
	assert.equal(offline.player.creatures[0].task, "agua");
	assert.equal(offline.player.creatures[0].cargo.resource, "agua");
	assert.deepEqual(offline.player, parallel.player);
	// Simula um salvamento da v0.4 no esquema temporário.
	const legacy = alice.player.creatures.map(({ id, role, species, level }) => ({
		id,
		role,
		species,
		level,
	}));
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state-'eggs','{creatures}',$1::jsonb) WHERE id=$2",
		[JSON.stringify(legacy), alice.player.id],
	);
	const c = await client();
	const resume = { type: "resume", token: alice.token };
	const saved = await c({ ...resume, incremental: true }, "welcome");
	assert.equal(saved.player.id, alice.player.id);
	assert.deepEqual(saved.player.eggs, []);
	assert.equal(saved.player.terrain.length, 14);
	assert.ok(saved.player.creatures.every((c) => c.position && c.genes));
	assert.ok(saved.player.genetics.rules.incubationMs > 0);
	assert.equal(saved.player.buildings.length, 2);
	assert.equal(saved.player.resources.madeira, 97);
	assert.equal((await c({ ...collect, commandId: 1 })).code, "STALE");
	await c({ type: "logout" }, "logout");
	assert.equal((await (await client())(resume)).code, "EXPIRED");
	const login = { ...credentials, type: "login" };
	const d = await client();
	assert.equal(
		(await d({ ...login, password: randomUUID() })).code,
		"AUTH_FAILED",
	);
	const logged = await d(login, "welcome");
	assert.equal(logged.player.xp, 12);
	await db.query(
		"UPDATE sessions SET created_at=now()-interval '2 days',expires_at=now()-interval '1 day' WHERE token_hash=$1",
		[createHash("sha256").update(logged.token).digest()],
	);
	assert.equal((await d(collect)).code, "EXPIRED");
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
	const tables = ["accounts", "colonies", "inventory"];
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
		url.searchParams.set("options", `-c search_path=${restored}`);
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
		assert.equal(recovered.player.xp, 12);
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
			action: { ...build.action, x: 4, y: 4, building: "laboratorio" },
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
			assert.equal(response.player.xp, 22);
			assert.equal(response.player.buildings.length, 3);
		}
		assert.equal(independent.player.id, other.player.id);
		assert.equal(independent.player.buildings.length, 2);
		assert.equal(independent.player.resources.cristal, 5);
		const sync = await secondAlice({ type: "sync" }, "state");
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
			"terrain",
		]);
		assert.equal(map.id, target);
		assert.equal(map.buildings.length, 3);
		assert.equal(
			(await otherBob({ ...visit, action: buy.action })).code,
			"INVALID",
		);
		assert.equal((await otherBob({ ...buy, target })).code, "INVALID");
		await secondAlice({ ...access, allow: false }, "permission");
		assert.equal((await otherBob(visit)).code, "FORBIDDEN");
		await restoredClient(access, "permission");
		const [first, second, breeder] = sync.player.creatures;
		const fuse = {
			type: "action",
			action: { type: "fuse", first: first.id, second: second.id },
		};
		const breed = {
			type: "action",
			action: { type: "breed", first: first.id, second: breeder.id },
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
			assert.equal(unchanged.player.creatures.length, 3);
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
		const beforeRestart = (await secondAlice({ type: "sync" }, "state")).player;
		assert.equal(beforeRestart.creatures.length, 4);
		assert.equal(beforeRestart.eggs.length, 1);
		assert.equal(beforeRestart.resources.cristal, 3);
		assert.equal(beforeRestart.resources.agua, 70);
		assert.equal(
			beforeRestart.resources.polen,
			sync.player.resources.polen - 25,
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
		const arrivals = await Promise.all([
			reconnectAlice(restart, "welcome"),
			parallelAlice(restart, "welcome"),
		]);
		const born = arrivals[0].player;
		assert.deepEqual(born, arrivals[1].player);
		assert.equal(born.eggs.length, 0);
		assert.equal(born.creatures.length, 5);
		assert.equal(born.creatures[4].id, beforeRestart.eggs[0].id);
		assert.deepEqual(born.creatures[4].origin.parents, [first.id, breeder.id]);
		assert.deepEqual(
			born.creatures[3].origin,
			beforeRestart.creatures[3].origin,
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
			{ type: "research", project: "logistics" },
			{ type: "evolve", creature: first.id, target: 2 },
			{
				type: "battle",
				encounter: "grove",
				team: [first.id, second.id, breeder.id],
			},
		]) {
			const request = { type: "action", action };
			const race = await Promise.all([
				reconnectAlice(request, "race"),
				parallelAlice(request, "race"),
			]);
			assert.deepEqual(race.map((r) => r.code ?? r.type).sort(), [
				"STALE",
				"state",
			]);
			assert.deepEqual(race[0].player, race[1].player);
		}
		const persisted = (await (await client())(restart, "welcome")).player;
		assert.deepEqual(persisted.progress.claimed, ["shelter", "lab"]);
		assert.deepEqual(persisted.progress.research, ["logistics"]);
		assert.equal(persisted.creatures[0].level, 2);
		assert.equal(persisted.resources.cristal, 2);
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
await db.query("UPDATE colonies SET state=state-'mine' WHERE id=$1",[target]);
const assignedMiner=(await reconnectAlice({type:"action",action:{type:"assign",creature:first.id,task:"cristal"}},"state")).player;
assert.equal(assignedMiner.mine.stock,5);
assert.ok(assignedMiner.sources.some(s=>s.resource==="cristal"));
await db.query("UPDATE colonies SET produced_at=now()-interval '201 seconds' WHERE id=$1",[target]);
const mined=(await reconnectAlice({type:"sync"},"state")).player;
assert.ok(mined.resources.cristal>practice.resources.cristal);
const resumedMiner=(await (await client())(restart,"welcome")).player;
assert.deepEqual(resumedMiner.mine,mined.mine);
assert.equal(resumedMiner.resources.cristal,mined.resources.cristal);
	} finally {
		await db.query("ROLLBACK");
		await db.query(`DROP SCHEMA ${restored} CASCADE`);
	}
});
