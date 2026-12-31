import assert from "node:assert/strict";
import test from "node:test";
import { monitor, probe } from "../scripts/monitor-docker.mjs";

test("monitor isola falhas sem expor o conteúdo das respostas", async () => {
	assert.deepEqual(await probe({
		servidor: async () => true,
		prontidao: async () => false,
		websocket: async () => { throw Error("detalhes internos"); },
	}), ["prontidao", "websocket"]);
});

test("monitor ignora falha transitória e avisa uma vez por queda e recuperação", () => {
	const events = [];
	const update = monitor((...event) => events.push(event));
	update(["painel"]);
	update([]);
	update(["prontidao"]);
	update(["prontidao", "websocket"]);
	update(["prontidao", "websocket"]);
	update(["prontidao"]);
	update([]);
	update([]);
	assert.deepEqual(events, [
		["alerta", "prontidao"], ["alerta", "websocket"],
		["recuperado", "websocket"], ["recuperado", "prontidao"],
	]);
});
