import { strict as assert } from "node:assert";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { get } from "node:https";
import { checkServerIdentity } from "node:tls";
import { WebSocket } from "ws";

const port = process.argv[2] === "docker" ? 3002 : 3001;
const secure = process.argv[2] === "https";
const origin = `${secure ? "https" : "http"}://127.0.0.1:${port}`;
for (const path of ["/", "/health/live", "/health/ready"]) {
	const response = await fetch(origin + path, { signal: AbortSignal.timeout(12000) });
	assert.equal(response.status, 200, path);
	assert.equal(response.headers.get("X-Minimun-Environment"), "homolog");
	if (path === "/") assert.match(await response.text(), /<title>\[Homologação\]/);
	else assert.deepEqual(await response.json(), { status: "ok" });
}
if (port === 3002) {
	const admin = "http://127.0.0.1:3003";
	const check = async (url, status, from) => {
		const response = await fetch(url, {
			signal: AbortSignal.timeout(5000),
			...(from && { method: "POST", headers: { Origin: from, "Content-Type": "application/json" }, body: "{}" }),
		});
		assert.equal(response.status, status, url);
		await response.body?.cancel();
	};
	for (const path of ["/admin", "/admin/page.js", "/admin/style.css"]) {
		await check(admin + path, 200);
		await check(origin + path, 404);
	}
	await check(`${admin}/game.js`, 404);
	await check(`${origin}/admin/data`, 404, origin);
	await check(`${admin}/admin/data`, 403, origin);
	await check(`${admin}/admin/data`, 401, admin);
	console.log(`Painel local em ${admin}/admin com acesso separado do jogo.`);
	const lanIP = process.env.HOMOLOG_LAN_IP;
	const ip = process.env.HOMOLOG_PUBLIC_IP;
	if (ip && lanIP) {
		const host = `${ip}:3002`;
		const options = {
			ca: readFileSync(".homolog/game.crt"),
			headers: { Host: host },
			checkServerIdentity: (_, cert) => checkServerIdentity(ip, cert),
		};
		for (const [path, expected] of [["/", 200], ["/admin", 404], ["/health/ready", 404]]) {
			const req = get(`https://${lanIP}:3002${path}`, { ...options, signal: AbortSignal.timeout(6000) });
			const [response] = await once(req, "response");
			response.resume();
			assert.equal(response.statusCode, expected);
		}
		for (const scheme of ["http", "https"]) {
			const client = new WebSocket(`wss://${lanIP}:3002`, {
				...options, origin: `${scheme}://${host}`, handshakeTimeout: 5000,
			});
			if (scheme === "http") {
				const [error] = await once(client, "error");
				assert.match(error.message, /401/);
				continue;
			}
			try {
				const [data] = await once(client, "message", { signal: AbortSignal.timeout(6000) });
				const mode = JSON.parse(String(data));
				assert.equal(mode.accounts, true);
				assert.equal(mode.localMail, false);
				assert.equal(mode.canRequestReset, false);
				assert.equal(mode.canSetEmail, true);
			} finally {
				client.close();
			}
		}
		console.log(`Gateway de https://${host} validado internamente em HTTPS e WSS.`);
	}
	if (lanIP) {
		const lan = `http://${lanIP}:3002`;
		await check(`${lan}/`, 200);
		await check(`${lan}/admin`, 404);
		const url = `ws://${lanIP}:3002`;
		const denied = new WebSocket(url, { origin, handshakeTimeout: 5000 });
		const [error] = await once(denied, "error");
		assert.match(error.message, /401/);
		const client = new WebSocket(url, { origin: lan, handshakeTimeout: 5000 });
		try {
			const [data] = await once(client, "message", { signal: AbortSignal.timeout(6000) });
			const mode = JSON.parse(String(data));
			assert.equal(mode.type, "mode");
			assert.equal(mode.accounts, true);
			assert.equal(mode.localMail, false);
			assert.equal(mode.canRequestReset, true);
			assert.equal(mode.canSetEmail, true);
			console.log(`Jogo na rede local em ${lan} com WebSocket disponível.`);
		} finally {
			client.close();
		}
	}
}
const endpoint = origin.replace(/^http/, "ws");
if (secure) {
	const rejected = new WebSocket(endpoint, { origin: origin.replace("https:", "http:"), handshakeTimeout: 5000 });
	const [error] = await once(rejected, "error");
	assert.match(error.message, /401/);
}
const socket = new WebSocket(endpoint, { origin, handshakeTimeout: 5000 });
try {
	const [data] = await once(socket, "message", { signal: AbortSignal.timeout(6000) });
	const message = JSON.parse(String(data));
	assert.equal(message.type, "mode");
	assert.equal(message.accounts, true);
	console.log(`Homologação em ${origin} com PostgreSQL e ${secure ? "WSS" : "WebSocket"} disponíveis.`);
} finally {
	socket.close();
}
