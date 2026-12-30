import { strict as assert } from "node:assert";
import { once } from "node:events";
import { WebSocket } from "ws";

const port = process.argv[2] === "docker" ? 3002 : 3001;
const origin = `http://127.0.0.1:${port}`;
for (const path of ["/", "/health/live", "/health/ready"]) {
	const response = await fetch(origin + path, { signal: AbortSignal.timeout(12000) });
	assert.equal(response.status, 200, path);
	assert.equal(response.headers.get("X-Minimun-Environment"), "homolog");
	if (path === "/") assert.match(await response.text(), /<title>\[Homologação\]/);
	else assert.deepEqual(await response.json(), { status: "ok" });
}
const socket = new WebSocket(`ws://127.0.0.1:${port}`, { origin, handshakeTimeout: 5000 });
try {
	const [data] = await once(socket, "message", { signal: AbortSignal.timeout(6000) });
	const message = JSON.parse(String(data));
	assert.equal(message.type, "mode");
	assert.equal(message.accounts, true);
	console.log(`Homologação em ${origin} com HTTP, PostgreSQL e WebSocket disponíveis.`);
} finally {
	socket.close();
}
