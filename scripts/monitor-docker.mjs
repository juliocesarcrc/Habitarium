import { once } from "node:events";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { WebSocket } from "ws";

const game = "http://127.0.0.1:3002";
const admin = "http://127.0.0.1:3003";

async function http(url, expectedTitle) {
	const response = await fetch(url, {
		signal: AbortSignal.timeout(5000),
		redirect: "error",
	});
	if (response.status !== 200 || response.headers.get("X-Minimun-Environment") !== "homolog") {
		await response.body?.cancel();
		return false;
	}
	if (expectedTitle) return (await response.text()).includes(expectedTitle);
	return (await response.json()).status === "ok";
}

async function websocket() {
	const socket = new WebSocket(game.replace("http:", "ws:"), {
		origin: game, handshakeTimeout: 4000, maxPayload: 8192,
	});
	try {
		const [data] = await once(socket, "message", { signal: AbortSignal.timeout(5000) });
		const message = JSON.parse(String(data));
		return message.type === "mode" && message.accounts === true;
	} finally {
		socket.terminate();
	}
}

const checks = {
	jogo: () => http(`${game}/`, "<title>[Homologação] Minimun —"),
	servidor: () => http(`${game}/health/live`),
	prontidao: () => http(`${game}/health/ready`),
	painel: () => http(`${admin}/admin`, "<title>[Homologação] Minimun · Administração"),
	websocket,
};

export async function probe(services = checks) {
	const names = Object.keys(services);
	const results = await Promise.allSettled(names.map(async (name) => services[name]()));
	return names.filter((_, i) => results[i].status !== "fulfilled" || results[i].value !== true);
}

export function monitor(report) {
	const failures = new Map();
	return (failed) => {
		for (const name of Object.keys(checks)) {
			const count = failures.get(name) ?? 0;
			if (failed.includes(name)) {
				failures.set(name, count + 1);
				if (count === 1) report("alerta", name);
			} else if (count) {
				failures.delete(name);
				if (count >= 2) report("recuperado", name);
			}
		}
	};
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	const args = process.argv.slice(2);
	if (args.length > 1 || (args.length && args[0] !== "--once")) {
		throw Error("Use npm run homolog:docker:monitor [-- --once]");
	}
	const report = (event, service) =>
		console.log(JSON.stringify({ time: new Date().toISOString(), event, service }));
	const update = monitor(report);
	let cycle = 0;
	for (;;) {
		const failed = await probe();
		if (cycle % 10 === 0) {
			console.log(JSON.stringify({
				time: new Date().toISOString(), event: failed.length ? "falha" : "ok", failed,
			}));
		}
		if (args.length) {
			process.exitCode = failed.length ? 1 : 0;
			break;
		}
		update(failed);
		cycle++;
		await pause(30000);
	}
}
