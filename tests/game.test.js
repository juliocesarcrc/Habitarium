import { legacyPlayer } from "./legacy.js";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import test from "node:test";
import { WebSocket } from "ws";
import { act, produce, settle } from "../dist/server/src/game.js";
import { request } from "../dist/shared/src/protocol.js";

test("produção, ocupação, saldo e fusão", () => {
	const p = legacyPlayer("1", "A");
	produce(p);
	assert.equal(p.resources.madeira, 120);
	assert.equal(p.creatures[0].cargo.amount, 6);
	produce(p);
	assert.equal(p.resources.madeira, 126);
	const lab = { type: "build", building: "laboratorio", x: 1, y: 1 };
	const fusion = {
		type: "fuse", consumeParents: true,
		first: p.creatures[0].id,
		second: p.creatures[1].id,
	};
	assert.equal(act(p, fusion).ok, false);
	assert.ok(act(p, lab).ok);
	assert.equal(act(p, lab).ok, false);
	assert.equal(p.resources.madeira, 76);
	const before = structuredClone(p);
	assert.equal(act(p, fusion).ok, false);
	assert.deepEqual(p, before);
	settle(p, 0, 5000);
	assert.ok(act(p, fusion).ok);
	assert.equal(p.creatures.length, 2);
	assert.equal(p.resources.cristal, 3);
	p.resources.madeira = 0;
	assert.equal(act(p, { ...lab, x: 3 }).ok, false);
	assert.equal(p.resources.cristal, 3);
});
test("validação estrita", () => {
	for (const action of [
		{ type: "collect" },
		{ type: "build", building: "constructor", x: 0, y: 0 },
		{ type: "build", building: "casa", x: -1, y: 0 },
		{ type: "build", building: "casa", x: 14.5, y: 0 },
		null,
	]) {
		assert.equal(
			request.safeParse({ v: 1, type: "action", commandId: 1, action }).success,
			false,
		);
	}
});
test("HTTP, duas sessões, isolamento e retomada", {
	timeout: 12000,
}, async (t) => {
	const child = spawn(process.execPath, ["dist/server/src/server.js"], {
		env: { ...process.env, DATABASE_URL: "", PORT: "0" },
		stdio: ["ignore", "pipe", "inherit"],
	});
	t.after(() => child.kill());
	const url = String((await once(child.stdout, "data"))[0]).trim();
	const home = await fetch(url);
	assert.equal(home.status, 200);
	assert.ok(home.headers.has("X-Minimun-Features"));
	const html = await home.text();
	assert.match(html, /<title>Minimun — Protótipo<\/title>/);
	assert.ok(html.includes("<strong>MINIMUN</strong>"));
	for (const path of [
		"/style.css",
		"/game.js",
		"/art.js",
		"/landscape.js",
		"/camera.js",
		"/sprites.js",
		"/network.js",
		"/shared/src/version.js",
		"/shared/src/pair.js",
	])
		assert.equal((await fetch(url + path)).status, 200);
	assert.equal((await fetch(`${url}/%ZZ`)).status, 404);
	const theme = await fetch(`${url}/assets/bosque-dos-pequenos.mp3`);
	assert.equal(theme.status, 200);
	assert.equal(theme.headers.get("content-type"), "audio/mpeg");
	const mp3 = Buffer.from(await theme.arrayBuffer());
	assert.equal(mp3.toString("ascii", 0, 3), "ID3");
	assert.ok(mp3.includes("Bosque dos Pequenos"));
	for (const file of [
		"terrain.svg",
		"icons.png",
		"colony.png",
		"creatures.png",
		"walking.png",
		"eggs.png",
	]) {
		const res = await fetch(`${url}/assets/${file}`);
		assert.equal(res.status, 200);
		assert.equal(
			res.headers.get("content-type"),
			file.endsWith(".svg") ? "image/svg+xml" : "image/png",
		);
		assert.equal(res.headers.get("x-content-type-options"), "nosniff");
		await res.arrayBuffer();
	}
	assert.equal((await fetch(`${url}/assets/other.png`)).status, 404);
	async function client() {
		const ws = new WebSocket(url.replace("http", "ws"));
		t.after(() => ws.terminate());
		const queue = [];
		let wake;
		ws.on("message", (data) => {
			queue.push(JSON.parse(data));
			wake?.();
		});
		await once(ws, "open");
		return {
			ws,
			send: (msg) => ws.send(JSON.stringify({ v: 1, ...msg })),
			async next(type) {
				while (true) {
					if (!queue.length)
						await new Promise((resolve) => {
							wake = resolve;
						});
					const m = queue.shift();
					assert.equal(m.v, 1);
					if (m.type === type) return m;
				}
			},
		};
	}
	const a = await client(),
		b = await client();
	const join = { type: "join", name: "Ana" };
	const build = { type: "action", commandId: 1, action: { type: "build", building: "casa", x: 0, y: 0 } };
	a.send(build);
	assert.equal((await a.next("error")).code, "JOIN_REQUIRED");
	a.ws.send("{");
	assert.equal((await a.next("error")).code, "INVALID");
	a.send(join);
	const { token } = await a.next("welcome");
	const first = (await a.next("state")).player;
	b.send({ ...join, id: first.id });
	assert.equal((await b.next("error")).code, "INVALID");
	b.send(join);
	const second = await b.next("state");
	assert.notEqual(first.id, second.player.id);
	assert.equal(second.world.players.length, 2);
	assert.ok(!JSON.stringify(second).includes(token));
	build.action.x = first.terrain[0].findIndex((_, x) => !first.sources.some((s) => s.x === x && s.y === 0));
	a.send(build);
	assert.equal((await a.next("state")).player.xp, 10);
	b.send({
		type: "action",
		commandId: 1,
		action: {
			type: "build",
			building: "casa",
			x: second.player.terrain[0].findIndex(
				(_, x) => !second.player.sources.some((s) => s.x === x && s.y === 0),
			),
			y: 0,
		},
	});
	assert.equal((await b.next("state")).player.xp, 10);
	a.ws.close();
	await once(a.ws, "close");
	while ((await b.next("world")).world.players.length !== 1) {}
	const c = await client();
	c.send({ ...join, token });
	const resumed = (await c.next("state")).player;
	assert.equal(resumed.id, first.id);
	assert.equal(resumed.xp, 10);
	c.ws.send(Buffer.from("binary"));
	assert.equal((await c.next("error")).code, "INVALID");
	const closed = once(c.ws, "close");
	c.ws.send("x".repeat(2049));
	assert.equal((await closed)[0], 1009);
	const flood = await client();
	const limited = once(flood.ws, "close");
	for (let i = 0; i < 21; i++) flood.ws.send("{}");
	assert.equal((await limited)[0], 1008);
});
