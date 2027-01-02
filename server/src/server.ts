import {adminApi, adminHost} from "./admin.js";
import { snapshotPlayer } from "./world.js";
import { fish, encounterPercent } from "./config/fishing.config.js";
import { pool } from "./accounts.js";
import { attachAccounts } from "./accountSockets.js";
import { randomUUID } from "node:crypto";
import { readFile, readFileSync } from "node:fs";
import { createServer as createSecureServer } from "node:https";
import { BlockList, isIPv4 } from "node:net";
import { networkInterfaces } from "node:os";
import { createServer, type RequestListener } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { request, motionMs } from "../../shared/src/protocol.js";
import { send, rateWindow, maxPayload } from "./transport.js";
import { act, newPlayer, settle, SPECIES, type Player } from "./game.js";

const files = new Map(
	Object.entries({
		"/": "client/index.html",
		"/index.html": "client/index.html",
		"/admin": "client/admin.html",
		"/admin/": "client/admin.html",
		"/admin/style.css": "client/admin.css",
		"/admin/page.js": "dist/client/src/admin.js",
		"/style.css": "client/style.css",
		"/game.js": "dist/client/src/game.js",
		"/exploration.js": "dist/client/src/exploration.js",
		"/tutorial.js": "dist/client/src/tutorial.js",
		"/fieldMotion.js": "dist/client/src/fieldMotion.js",
		"/camera.js": "dist/client/src/camera.js",
		"/landscape.js": "dist/client/src/landscape.js",
		"/art.js": "dist/client/src/art.js",
		"/sprites.js": "dist/client/src/sprites.js",
		"/assets/walking.png": "client/assets/walking.png",
		"/assets/creatures.png": "client/assets/creatures.png",
		"/assets/colony.png": "client/assets/colony.png",
		"/assets/clareira.png": "client/assets/clareira.png",
		"/assets/clareira-panoramica.png": "client/assets/clareira-panoramica.png",
		"/assets/clareira-vertical.png": "client/assets/clareira-vertical.png",
		"/assets/bosque-dos-pequenos.mp3": "client/assets/bosque-dos-pequenos.mp3",
		"/assets/icons.png": "client/assets/icons.png",
		"/assets/eggs.png": "client/assets/eggs.png",
		"/assets/fish.png": "client/assets/fish.png",
		"/assets/bruce.png": "client/assets/bruce.png",
		"/assets/field.png": "client/assets/field.png",
		"/assets/terrain.svg": "client/assets/terrain.svg",
		"/network.js": "dist/client/src/network.js",
		"/shared/src/sync.js": "dist/shared/src/sync.js",
		"/shared/src/pair.js": "dist/shared/src/pair.js",
		"/shared/src/version.js": "dist/shared/src/version.js",
	}),
);
const stage = process.env.MINIMUN_STAGE;
const container = stage === "docker";
const dockerIP = container ? process.env.HOMOLOG_LAN_IP : undefined;
const publicIP = container ? process.env.HOMOLOG_PUBLIC_IP : undefined;
if (publicIP && (!dockerIP || !isIPv4(publicIP) || publicIP === dockerIP || publicIP.startsWith("127.")))
	throw Error("HOMOLOG_PUBLIC_IP inválido");
if (dockerIP && (!isIPv4(dockerIP) || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(dockerIP)))
	throw Error("HOMOLOG_LAN_IP inválido");
if (stage && (!["local", "docker"].includes(stage) || !pool ||
	process.env.PORT !== (container ? "3002" : "3001") || process.env.LAN_IP))
	throw Error("Configuração de homologação inválida.");
function stageLog(event: string, details = {}) {
	console.log(JSON.stringify({ time: new Date().toISOString(), stage, event, ...details }));
}
const tls = process.env.HOMOLOG_TLS === "1";
if (tls && stage !== "local") throw Error("TLS de teste exige homologação local.");
const server = tls
	? createSecureServer({
			key: readFileSync(".homolog/localhost.key"),
			cert: readFileSync(".homolog/localhost.crt"),
		})
	: createServer();
const handleRequest: RequestListener = (req, res) => {
	const path = req.url?.split("?")[0] ?? "";
	const adminPath = path === "/admin" || path.startsWith("/admin/");
	if (container && req.socket.localPort === 3003) {
		// Compose publishes this listener only on the host's IPv4 loopback.
		if (!["localhost:3003", "127.0.0.1:3003"].includes(req.headers.host ?? ""))
			return res.writeHead(404).end();
		if (path === "/" && req.method === "GET")
			return res.writeHead(302, { Location: "/admin" }).end();
		if (!adminPath) return res.writeHead(404).end();
	} else if (adminPath && (container || !adminHost(req))) {
		return res.writeHead(404).end();
	}
	if (stage) {
		res.setHeader("X-Minimun-Environment", "homolog");
		res.setHeader("X-Robots-Tag", "noindex");
		if (req.method === "GET" && (path === "/health/live" || path === "/health/ready")) {
			const reply = (ok: boolean) => {
				res.writeHead(ok ? 200 : 503, {
					"Content-Type": "application/json", "Cache-Control": "no-store",
				}).end(JSON.stringify({ status: ok ? "ok" : "unavailable" }));
			};
			if (path === "/health/live") return reply(true);
			if (!pool) return reply(false);
			return void pool.query("SELECT id FROM colonies LIMIT 0")
				.then(() => reply(true), () => {
					stageLog("database_unavailable");
					reply(false);
				});
		}
	}
	if (adminPath) {
		res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
		res.setHeader("Referrer-Policy", "no-referrer");
		if (req.method !== "GET") return void adminApi(req, res);
	}
	const file = files.get(path);
	if (!file || req.method !== "GET") return res.writeHead(404).end();
	readFile(file, (err, data) => {
		if (err) {
			console.error("static_error", err.code);
			return res.writeHead(500).end();
		}
		const mime = file.endsWith(".mp3")
			? "audio/mpeg"
			: file.endsWith(".png")
				? "image/png"
				: file.endsWith(".svg")
					? "image/svg+xml"
					: file.endsWith(".html")
						? "text/html; charset=utf-8"
						: file.endsWith(".js")
							? "text/javascript; charset=utf-8"
							: "text/css; charset=utf-8";
		res
			.writeHead(200, {
				"Content-Type": mime,
				"X-Content-Type-Options": "nosniff",
				"Cache-Control": "no-store",
				"X-Minimun-Features": "progression,expedition,mining,egg-market",
			})
			.end(stage && file.endsWith(".html")
				? data.toString("utf8").replace("<title>", "<title>[Homologação] ")
				: data);
	});
};
server.on("request", handleRequest);
if (container) {
	createServer(handleRequest).listen(3003, "0.0.0.0", () => {
		stageLog("admin_listening", { port: 3003 });
	});
}
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535)
	throw Error("PORT inválida");
// LAN access is opt-in and limited to one directly connected private subnet.
const lanIP = process.argv.includes("--local-only") ? undefined : process.env.LAN_IP?.trim();
const lan = new BlockList();
const adapter = Object.values(networkInterfaces())
	.flat()
	.find(
		(nic) =>
			nic && !nic.internal && nic.family === "IPv4" && nic.address === lanIP,
	);
const prefix = Number(adapter?.cidr?.split("/")[1]);
const allowLAN =
	!!lanIP &&
	isIPv4(lanIP) &&
	/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(lanIP) &&
	Number.isInteger(prefix) &&
	prefix >= (lanIP.startsWith("10.") ? 8 : lanIP.startsWith("172.") ? 12 : 16);
if (allowLAN) {
	lan.addSubnet(lanIP, prefix);
	server.prependListener("connection", (socket) => {
		if (
			socket.localAddress === "127.0.0.1" &&
			socket.remoteAddress === "127.0.0.1"
		)
			return;
		if (
			socket.localAddress !== lanIP ||
			!socket.remoteAddress ||
			!lan.check(socket.remoteAddress)
		)
			socket.destroy();
	});
} else if (lanIP) {
	console.warn(
		"LAN_IP inválido ou indisponível. Acesso apenas neste computador.",
	);
}
const wss = new WebSocketServer({
	server,
	maxPayload,
	verifyClient: ({ req }: { req: import("node:http").IncomingMessage }) => {
		const host = req.headers.host;
		if (publicIP && host === `${publicIP}:3002`)
			return req.headers.origin === `https://${host}`;
		const { localAddress, localPort } = req.socket;
		const suffix = localPort === 80 ? "" : `:${localPort}`;
		const names = container || localAddress === "127.0.0.1"
			? ["localhost", "127.0.0.1", dockerIP] : [lanIP];
		return (
			names.some((name) => name && host === name + suffix) &&
			((!tls && !(dockerIP && host === dockerIP + suffix) && req.headers.origin === undefined) ||
				req.headers.origin === `${tls ? "https" : "http"}://${host}`)
		);
	},
});
type Session = {
	player: Player;
	socket?: WebSocket;
	expires: number;
	producedAt: number;
};
const sessions = new Map<string, Session>();
function world() {
	return {
		players: Array.from(sessions.values())
			.filter((s) => s.socket)
			.map(({ player: p }) => ({
				id: p.id,
				name: p.name,
				level: p.level,
				creatureCount: p.creatures.length,
				online: true,
			})),
	};
}

function snapshot(s: Session) {
	if (s.socket)
		send(s.socket, {
			type: "state",
			player: snapshotPlayer(s.player),
			world: world(),
			species: SPECIES,
			fishing: { fish, encounterPercent },
		});
}
function broadcast() {
	const msg = { type: "world", world: world() };
	for (const s of sessions.values()) if (s.socket) send(s.socket, msg);
}
wss.on("connection", (ws) => {
	let alive = true;
	ws.on("pong", () => {
		alive = true;
	});
	const heartbeat = setInterval(() => {
		if (!alive) return ws.terminate();
		if (ws.readyState === 1) {
			alive = false;
			ws.ping();
		}
	}, 15000);
	ws.once("close", () => clearInterval(heartbeat));
});
if (pool) attachAccounts(wss);
else
	wss.on("connection", (ws) => {
		send(ws, { type: "mode", accounts: false });
		let session: Session | undefined;
		const allow = rateWindow();
		const timeout = setTimeout(() => ws.close(1008), 10000);
		const fail = (code: string, message = "Comando inválido.") =>
			send(ws, { type: "error", code, message });
		ws.on("error", () => console.warn("socket_error"));
		ws.on("message", (raw, binary) => {
			const now = Date.now();
			if (!allow()) return ws.close(1008);
			if (binary) return fail("INVALID");
			let input: unknown;
			try {
				input = JSON.parse(raw.toString());
			} catch {
				return fail("INVALID");
			}
			const parsed = request.safeParse(input);
			if (!parsed.success) return fail("INVALID");
			const msg = parsed.data;
			if (msg.type === "join") {
				if (session) return fail("ALREADY_JOINED");
				const token = msg.token ?? randomUUID();
				const prev = sessions.get(token);
				if (msg.token && (!prev || prev.expires <= now)) return fail("EXPIRED");
				if (prev?.socket) return fail("ACTIVE", "Sessão em uso em outra aba.");
				if (!prev && sessions.size >= 256) return ws.close(1013);
				session = prev ?? {
					player: newPlayer(randomUUID(), msg.name),
					expires: Infinity,
					producedAt: now,
				};
				session.producedAt = settle(session.player, session.producedAt, now);
				session.socket = ws;
				session.expires = Infinity;
				sessions.set(token, session);
				clearTimeout(timeout);
				send(ws, { type: "welcome", token });
				snapshot(session);
				broadcast();
				return;
			}
			if (!session) return fail("JOIN_REQUIRED");
			if (msg.commandId !== session.player.nextCommand) {
				fail("STALE", "Comando fora de ordem.");
				snapshot(session);
				return;
			}
			const { player } = session;
			const level = player.level;
			const count = player.creatures.length;
			session.producedAt = settle(player, session.producedAt, now);
			const result = act(player, msg.action);
			if (level !== player.level || count !== player.creatures.length)
				broadcast();
			if (!result.ok) return fail("DENIED", result.message);
			if (result.message) send(ws, { type: "notice", message: result.message });
			snapshot(session);
		});
		ws.on("close", () => {
			clearTimeout(timeout);
			if (session) {
				session.socket = undefined;
				session.expires = Date.now() + 1800000;
				broadcast();
			}
		});
	});
setInterval(() => {
	for (const [token, s] of sessions) {
		if (s.expires <= Date.now()) {
			sessions.delete(token);
			continue;
		}
		if (!s.socket) continue;
		const count = s.player.creatures.length;
		const nests = s.player.nests.length;
		const eggCount = s.player.eggs.length;
		const updated = settle(s.player, s.producedAt, Date.now());
		if (
			nests === s.player.nests.length &&
			eggCount === s.player.eggs.length &&
			updated === s.producedAt
		)
			continue;
		s.producedAt = updated;
		snapshot(s);
		if (count !== s.player.creatures.length) broadcast();
	}
}, motionMs).unref();
wss.on("error", (err) => {
	if ((err as NodeJS.ErrnoException).code === "EADDRINUSE") {
		console.error(
			`A porta ${port} já está em uso. Esta execução não iniciou o jogo. Se o servidor anterior está aberto em outro terminal, encerre-o com Ctrl+C e execute npm start novamente. Para identificar o processo no Windows, use netstat -ano | findstr :${port}`,
		);
	} else console.error("server_error", err.message);
	process.exitCode = 1;
});
server.listen(port, allowLAN || container ? "0.0.0.0" : "127.0.0.1", () => {
	const address = server.address();
	if (address && typeof address === "object") {
		if (stage) {
			stageLog("listening", { port: address.port, tls });
			setInterval(() => stageLog("heartbeat", {
				connections: wss.clients.size,
				rssBytes: process.memoryUsage().rss,
				uptimeSeconds: Math.floor(process.uptime()),
				waitingQueries: pool?.waitingCount,
			}), 60000).unref();
			return;
		}
		console.log(`http://127.0.0.1:${address.port}`);
		if (allowLAN) console.log(`Rede local: http://${lanIP}:${address.port}`);
	}
});
