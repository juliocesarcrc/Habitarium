import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { on, once } from "node:events";
import test from "node:test";
import { WebSocket } from "ws";

test("tarefas simultâneas de convidados mantêm a presença e isolam colônias", {
	timeout: 15000,
}, async (t) => {
	const server = spawn(process.execPath, ["dist/server/src/server.js"], {
		env: { ...process.env, PORT: "0", DATABASE_URL: "", LAN_IP: "" },
		stdio: ["ignore", "pipe", "inherit"],
	});
	t.after(() => server.kill());
	const url = String((await once(server.stdout, "data"))[0]).trim().replace("http:", "ws:");
	const count = 16;
	let broadcasts = 0;
	async function join(index) {
		const ws = new WebSocket(url);
		t.after(() => ws.terminate());
		const messages = on(ws, "message", { signal: t.signal });
		const send = (msg) => ws.send(JSON.stringify({ v: 1, ...msg }));
		async function until(matches) {
			for (;;) {
				const { value } = await messages.next();
				const msg = JSON.parse(value[0]);
				assert.notEqual(msg.type, "error", msg.code);
				if (msg.type === "world") broadcasts++;
				if (matches(msg)) return msg;
			}
		}
		await once(ws, "open");
		const name = `Teste${index}`;
		send({ type: "join", name });
		const { player } = await until((m) => m.type === "state");
		assert.equal(player.name, name);
		await until((m) => m.type === "world" && m.world.players.length === count);
		return { ws, send, until, player };
	}
	const clients = await Promise.all(Array.from({ length: count }, (_, i) => join(i)));
	assert.equal(new Set(clients.map((c) => c.player.id)).size, count);
	broadcasts = 0;
	const times = [];
	for (let commandId = 1; commandId <= 4; commandId++) {
		await Promise.all(clients.map(async ({ send, until, player }) => {
			const task = commandId % 2 ? null : "agua";
			const start = performance.now();
			send({ type: "action", commandId, action: { type: "assign", creature: player.creatures[0].id, task } });
			const result = await until((m) => m.type === "state" && m.player.nextCommand === commandId + 1);
			times.push(performance.now() - start);
			assert.equal(result.player.id, player.id);
			assert.equal(result.player.creatures[0].task, task);
		}));
	}
	const leaving = clients.pop();
	leaving.ws.close();
	await Promise.all(clients.map(async ({ until }) => {
		const { world } = await until((m) => m.type === "world" && m.world.players.length === count - 1);
		assert.ok(!world.players.some((p) => p.id === leaving.player.id));
	}));
	times.sort((a, b) => a - b);
	t.diagnostic(`${times.length} comandos, p95 ${times[Math.ceil(times.length * 0.95) - 1].toFixed(1)} ms, ${broadcasts} mensagens de presença lidas`);
	assert.equal(broadcasts, count - 1);
});
