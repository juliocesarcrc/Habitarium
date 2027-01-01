import { spawn, execFileSync } from "node:child_process";
import { randomUUID, scryptSync } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "pg";
import { WebSocket } from "ws";
import { newPlayer } from "../dist/server/src/game.js";
import { hatch } from "../dist/server/src/breeding.js";
import { SPECIES, rules } from "../dist/server/src/catalog.js";

test("administração local, créditos únicos, presentes, moderação e revogação", {
	skip: !process.env.TEST_DATABASE_URL,
	timeout: 45000,
}, async (t) => {
	const schema = `admin_${randomUUID().replaceAll("-", "")}`;
	const url = new URL(process.env.TEST_DATABASE_URL);
	const db = new Client({ connectionString: url.href });
	await db.connect();
	await db.query(`CREATE SCHEMA ${schema}`);
	let child;
	t.after(async () => {
		child?.kill();
		await db.query(`DROP SCHEMA ${schema} CASCADE`);
		await db.end();
	});
	await db.query(`SET search_path TO ${schema}`);
	url.searchParams.set("options", `-c search_path=${schema}`);
	const env = { ...process.env, DATABASE_URL: url.href, PORT: "0", LAN_IP: "" };
	const run = (file, ...args) =>
		execFileSync(process.execPath, [`dist/server/src/${file}.js`, ...args], {
			env,
		});
	run("migrate");
	const password = randomUUID(),
		salt = randomUUID();
	const hash = scryptSync(password, salt, 64, {
		N: 131072,
		r: 8,
		p: 1,
		maxmem: 192 * 1024 * 1024,
	}).toString("hex");
	async function create(name) {
		const { id, resources, ...state } = newPlayer(randomUUID(), name);
		state.buildings.push({ type: "casa", x: 0, y: 0, level: 1 });
		await db.query(
			"WITH a AS (INSERT INTO accounts(username,password_hash) VALUES($1,$2) RETURNING id) INSERT INTO colonies(account_id,name,id,state) SELECT id,$1,$3,$4 FROM a",
			[name, `scrypt-v1$${salt}$${hash}`, id, state],
		);
		await db.query(
			"INSERT INTO inventory SELECT $1,key,value::int FROM jsonb_each_text($2::jsonb)",
			[id, resources],
		);
		return id;
	}
	const admin = await create("gestor"),
		colony = await create("jogador");
	run("adminRole", "grant", "gestor");
	child = spawn(process.execPath, ["dist/server/src/server.js"], {
		env,
		stdio: ["ignore", "pipe", "inherit"],
	});
	const base = String((await once(child.stdout, "data"))[0]).trim();
	assert.equal((await fetch(`${base}/admin`)).status, 200);
	let cookie = "";
	async function post(path, data, expected = 200, origin = base) {
		const response = await fetch(`${base}/admin/${path}`, {
			method: "POST",
			headers: { "content-type": "application/json", origin, cookie },
			body: JSON.stringify(data),
		});
		const result = await response.json();
		assert.equal(
			response.status,
			expected,
			JSON.stringify(result).slice(0, 150),
		);
		if (response.headers.has("set-cookie"))
			cookie = response.headers.get("set-cookie").split(";")[0];
		return result;
	}
	async function game(msg) {
		const ws = new WebSocket(base.replace("http", "ws"));
		t.after(() => ws.terminate());
		await once(ws, "message");
		ws.send(JSON.stringify({ v: 1, ...msg }));
		return JSON.parse((await once(ws, "message"))[0]);
	}
	const credentials = { username: "jogador", password };
	const token = (await game({ type: "login", ...credentials })).token;
	assert.ok(token);
	cookie = `minimun_admin=${token}`;
	const search = { page: 0, query: "jogador" };
	await post("data", search, 401);
	await post("login", credentials, 401);
	await post("login", { username: "gestor", password });
	await post("data", search, 403, "https://example.org");
	assert.equal((await post("data", search)).selected, colony);
	const cmd = (kind, extra = {}) => ({
		id: randomUUID(),
		kind,
		colony,
		reason: "Teste autorizado",
		...extra,
	});
	await post("action", cmd("ban", { colony: admin }), 403);
	await post("action", cmd("seals", { quantity: -1 }), 400);
	const credit = cmd("seals", { quantity: 15 });
	await post("action", credit);
	await post("action", credit, 409);
	const gift = { quantity: 1, species: "Bjorn" };
	await post("action", cmd("egg", gift));
	await post("action", cmd("creature", { ...gift, species: "Folhacero" }));
	await post("action", cmd("egg", { ...gift, quantity: 2 }), 409);
	const view = await post("data", search);
	assert.deepEqual(view.catalog.map((s) => s.id).sort(), Object.keys(SPECIES).sort());
	for (const { id, name, rarity, role } of view.catalog) {
		assert.equal(name, SPECIES[id].name);
		assert.equal(rarity, SPECIES[id].rarity);
		assert.equal(role, rules.fixedRoles[id]);
	}
	const ranks = ["Comum", "Incomum", "Rara", "Épica", "Lendária"];
	assert.deepEqual([...new Set(view.catalog.map((s) => s.rarity))], ranks);
	for (const [i, item] of view.catalog.entries()) {
		if (!i) continue;
		const previous = view.catalog[i - 1];
		assert.ok(
			previous.rarity === item.rarity
				? previous.name.localeCompare(item.name, "pt-BR") <= 0
				: ranks.indexOf(previous.rarity) < ranks.indexOf(item.rarity),
		);
	}
	assert.equal(view.history.length, 3);
	assert.equal(view.totals.discrepancies, 0);
	assert.equal(view.colonies[0].seals, 15);
	assert.equal(view.ledger[0].kind, "admin");
	const { state } = (
		await db.query("SELECT state FROM colonies WHERE id=$1", [colony])
	).rows[0];
	assert.equal(state.creatures.at(-1).species, "Folhacero");
	assert.equal(state.eggs[0].rarity, "Rara");
	assert.ok(state.creatures.at(-1).ivs);
	const eggIVs = structuredClone(state.eggs[0].ivs);
	assert.ok(eggIVs);
	state.eggs[0].readyAt = 1;
	hatch({ ...state, id: colony }, 1);
	assert.equal(state.creatures.at(-1).origin.method, "admin");
	assert.deepEqual(state.creatures.at(-1).ivs, eggIVs);
	// Exercise the real account transaction in the same isolated schema.
	await db.query("UPDATE inventory SET quantity=100 WHERE colony_id=$1 AND resource='cristal'", [colony]);
	await assert.rejects(db.query(
		"INSERT INTO seal_ledger(colony_id,kind,reference,delta) VALUES($1,'expansion','1',-4)", [colony],
	), {code:"23514"});
	await assert.rejects(db.query(
		"UPDATE colonies SET state=jsonb_set(state,'{expansions}','[[]]'::jsonb) WHERE id=$1", [colony],
	), {code:"23514"});
	const ws = new WebSocket(base.replace("http", "ws"));
	t.after(() => ws.terminate());
	const waitState = () => new Promise(resolve => {
		function receive(raw) {
			const msg = JSON.parse(raw);
			if(msg.type !== "state") return;
			ws.off("message", receive);
			resolve(msg.player);
		}
		ws.on("message", receive);
	});
	await once(ws,"message");
	const start = waitState();
	ws.send(JSON.stringify({v:1,type:"resume",token}));
	const initial = await start;
	const purchase = JSON.stringify({v:1,type:"action",commandId:initial.nextCommand,
		action:{type:"expand",step:1,confirmed:true}});
	const update = waitState();
	ws.send(purchase);
	const expanded = await update;
	assert.equal(expanded.terrain.length,15);
	assert.equal(expanded.resources.cristal,0);
	assert.equal(expanded.exchange.seals,10);
	const replay = waitState();
	ws.send(purchase);
	assert.deepEqual((await replay).terrain,expanded.terrain);
	const audit = await post("data",search);
	assert.equal(audit.ledger[0].kind,"expansion");
	assert.equal(Number(audit.ledger[0].delta),-5);
	assert.equal(audit.totals.discrepancies,0);
	await post("action", cmd("suspend", { hours: 24 }));
	assert.equal((await post("data", search)).colonies[0].status, "Suspensa");
	assert.equal((await game({ type: "resume", token })).code, "EXPIRED");
	assert.equal(
		(await game({ type: "login", ...credentials })).code,
		"AUTH_FAILED",
	);
	await post("action", cmd("restore"));
	assert.equal((await game({ type: "login", ...credentials })).type, "welcome");
	await post("action", cmd("ban"));
	assert.equal(
		(await game({ type: "login", ...credentials })).code,
		"AUTH_FAILED",
	);
	await post("action", cmd("restore"));
	assert.equal((await game({ type: "login", ...credentials })).type, "welcome");
	await post("action", cmd("suspend", { hours: 1 }));
	await db.query(
		"UPDATE accounts SET suspended_until=clock_timestamp()-interval '1 minute' WHERE username='jogador'",
	);
	assert.equal((await post("data", search)).colonies[0].status, "Ativa");
	await create("gestor2");
	run("adminRole", "grant", "gestor2");
	run("adminRole", "revoke", "gestor");
	await post("data", search, 401);
	await post("login", { username: "gestor2", password });
	assert.equal((await post("data", search)).username, "gestor2");
	await post("logout", {});
	await post("data", search, 401);
});
