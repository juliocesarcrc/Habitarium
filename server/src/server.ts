import { snapshotPlayer } from "./world.js";
import { pool } from "./accounts.js";
import { attachAccounts } from "./accountSockets.js";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs";
import { createServer } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import { request } from "../../shared/src/protocol.js";
import { send, rateWindow, maxPayload } from "./transport.js";
import { act, newPlayer, settle, SPECIES, type Player } from "./game.js";

const files = new Map(
	Object.entries({
		"/": "client/index.html",
		"/index.html": "client/index.html",
		"/style.css": "client/style.css",
		"/game.js": "dist/client/src/game.js",
		"/network.js": "dist/client/src/network.js",
		"/shared/src/sync.js": "dist/shared/src/sync.js",
		"/shared/src/version.js": "dist/shared/src/version.js",
	}),
);
const server = createServer((req, res) => {
	const file = files.get(req.url?.split("?")[0] ?? "");
	if (!file || req.method !== "GET") return res.writeHead(404).end();
	readFile(file, (err, data) => {
		if (err) {
			console.error("static_error", err.code);
			return res.writeHead(500).end();
		}
		const mime = file.endsWith(".html")
			? "text/html"
			: file.endsWith(".js")
				? "text/javascript"
				: "text/css";
		res
			.writeHead(200, {
				"Content-Type": `${mime}; charset=utf-8`,
				"X-Content-Type-Options": "nosniff",
				"Cache-Control": "no-store",
				"X-Habitarium-Features": "progression,expedition,mining,egg-market",
			})
			.end(data);
	});
});
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 0 || port > 65535)
	throw Error("PORT inválida");
const wss = new WebSocketServer({
	server,
	maxPayload,
	verifyClient: ({ req }: { req: import("node:http").IncomingMessage }) => {
		const host = req.headers.host;
		return (
			!!host &&
			/^(localhost|127\.0\.0\.1):\d+$/.test(host) &&
			(!req.headers.origin || req.headers.origin === `http://${host}`)
		);
	},
});
type Session = {
	player: Player;
	socket?: WebSocket;
	expires: number;
	lastCollect: number;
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
					lastCollect: 0,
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
			session.producedAt = settle(session.player, session.producedAt, now);
			if (msg.action.type === "collect") {
				if (now - session.lastCollect < 1000)
					return fail("WAIT", "Aguarde um segundo.");
				session.lastCollect = now;
			}
			const result = act(session.player, msg.action);
			if (!result.ok) return fail("DENIED", result.message);
			if (result.message) send(ws, { type: "notice", message: result.message });
			snapshot(session);
			broadcast();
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
	}
}, 1000).unref();
wss.on("error", (err) => {
	if ((err as NodeJS.ErrnoException).code === "EADDRINUSE") {
		console.error(
			`A porta ${port} já está em uso. Esta execução não iniciou o jogo. Se o servidor anterior está aberto em outro terminal, encerre-o com Ctrl+C e execute npm start novamente. Para identificar o processo no Windows, use netstat -ano | findstr :${port}`,
		);
	} else console.error("server_error", err.message);
	process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
	const address = server.address();
	if (address && typeof address === "object")
		console.log(`http://127.0.0.1:${address.port}`);
});
