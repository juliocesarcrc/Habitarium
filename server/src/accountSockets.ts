import { difference } from "../../shared/src/sync.js";
import { snapshotPlayer, terrainFor } from "./world.js";
import type { WebSocket, WebSocketServer } from "ws";
import type { z } from "zod";
import { accountRequest } from "../../shared/src/protocol.js";
import { send, rateWindow } from "./transport.js";
import {
	authenticate,
	colony,
	revoke,
	Refusal,
	visitIdentity,
	readMap,
} from "./accounts.js";
import { SPECIES, type Player } from "./game.js";
const errors: Record<string, string> = {
	FORBIDDEN: "Visita sem permissão ou jogador offline.",
	AUTH_FAILED:
		"N\u00e3o foi poss\u00edvel entrar ou cadastrar com esses dados.",
	EXPIRED: "Entre novamente.",
	WAIT: "Aguarde um segundo.",
	BUSY: "Aguarde a resposta anterior.",
	RATE_LIMIT: "Muitas tentativas. Aguarde um minuto.",
	UNAVAILABLE: "Banco indispon\u00edvel. Tente novamente.",
};

export function attachAccounts(wss: WebSocketServer) {
	const clients = new Map<
		WebSocket,
		{
			token: string;
			player: Player;
			revision: string;
			refresh: () => void;
			incremental: boolean;
		}
	>();
	const grants = new Map<string, WebSocket>();
	const key = (owner: string, visitor: string) => `${owner}:${visitor}`;
	function remove(client: WebSocket) {
		const entry = clients.get(client);
		if (!entry) return false;
		clients.delete(client);
		const id = entry.player.id;
		const offline = ![...clients.values()].some((c) => c.player.id === id);
		for (const [pair, host] of grants) {
			if (host === client || (offline && pair.endsWith(`:${id}`)))
				grants.delete(pair);
		}
		return true;
	}
	function world(viewer: string) {
		const players = new Map();
		for (const { player: p } of clients.values())
			players.set(p.id, {
				id: p.id,
				name: p.name,
				level: p.level,
				creatureCount: p.creatures.length,
				online: true,
				canVisit: grants.has(key(p.id, viewer)),
				allowed: grants.has(key(viewer, p.id)),
			});
		return { players: [...players.values()] };
	}
	function broadcast() {
		for (const [ws, entry] of clients)
			send(ws, { type: "world", world: world(entry.player.id) });
	}
	wss.on("connection", (ws, req) => {
		send(ws, { type: "mode", accounts: true });
		let pending = false;
		let previous:
			| { revision: string; player: ReturnType<typeof snapshotPlayer> }
			| undefined;
		function refresh() {
			if (busy) pending = true;
			else void processMessage();
		}
		let busy = false;
		const allow = rateWindow();
		const timeout = setTimeout(() => ws.close(1008), 120000);
		function fail(code: string, message?: string) {
			send(ws, {
				type: "error",
				code,
				message: message ?? errors[code] ?? "Comando inválido.",
			});
		}
		function disconnected() {
			if (remove(ws)) broadcast();
		}
		async function processMessage(msg?: z.infer<typeof accountRequest>) {
			if (busy) {
				if (msg) fail("BUSY");
				return;
			}
			busy = true;
			try {
				const current = clients.get(ws);
				let token = current?.token;
				let incremental = current?.incremental ?? false;
				if (
					msg?.type === "login" ||
					msg?.type === "register" ||
					msg?.type === "resume"
				) {
					incremental = msg.incremental ?? false;
					if (current) throw new Refusal("ALREADY_JOINED");
					token =
						msg.type === "resume"
							? msg.token
							: await authenticate(
									msg.type,
									msg.username,
									msg.password,
									req.socket.remoteAddress ?? "local",
								);
				}
				if (!token) throw new Refusal("JOIN_REQUIRED");
				if (msg?.type === "permission" || msg?.type === "visit") {
					const id = await visitIdentity(token);
					if (
						!current ||
						clients.get(ws) !== current ||
						current.player.id !== id ||
						id === msg.target
					)
						throw new Refusal("FORBIDDEN");
					if (msg.type === "permission") {
						if (![...clients.values()].some((c) => c.player.id === msg.target))
							throw new Refusal("FORBIDDEN");
						const pair = key(id, msg.target);
						if (msg.allow) grants.set(pair, ws);
						else grants.delete(pair);
						send(ws, {
							type: "permission",
							target: msg.target,
							allow: msg.allow,
						});
						broadcast();
						return;
					}
					const pair = key(msg.target, id);
					const host = grants.get(pair);
					const owner = host && clients.get(host);
					if (!owner || owner.player.id !== msg.target)
						throw new Refusal("FORBIDDEN");
					const map = await readMap(owner.token);
					if (
						map.id !== msg.target ||
						grants.get(pair) !== host ||
						clients.get(ws) !== current
					)
						throw new Refusal("FORBIDDEN");
					send(ws, {
						type: "visit",
						map: { ...map, terrain: terrainFor(map) },
					});
					return;
				}
				if (msg?.type === "logout") {
					await revoke(token);
					for (const [client, s] of clients)
						if (s.token === token) {
							remove(client);
							send(client, { type: "logout" });
							client.close(1000);
						}
					broadcast();
					return;
				}
				const { player, message, stale, revision } = await colony(
					token,
					msg?.type === "action" ? msg : undefined,
				);
				if (ws.readyState !== 1) return;
				clearTimeout(timeout);
				if (current && clients.get(ws) !== current) return;
				clients.set(ws, { token, player, revision, refresh, incremental });
				if (!current) send(ws, { type: "welcome", token });
				if (stale) fail("STALE", message);
				else if (message) send(ws, { type: "notice", message });
				const next = { player: snapshotPlayer(player), revision };
				if (!incremental || !previous || stale || msg?.type === "sync") {
					send(ws, {
						type: "state",
						...next,
						world: world(player.id),
						species: SPECIES,
					});
				} else if (previous.revision !== revision) {
					send(ws, { type: "patch", ...difference(previous, next) });
				}
				previous = next;
				if (
					!current ||
					player.level !== current.player.level ||
					player.creatures.length !== current.player.creatures.length
				)
					broadcast();
				for (const [other, peer] of clients) {
					if (
						other !== ws &&
						peer.incremental &&
						peer.player.id === player.id &&
						BigInt(peer.revision) < BigInt(revision)
					)
						peer.refresh();
				}
			} catch (error) {
				if (error instanceof Refusal) {
					fail(
						error.message,
						typeof error.cause === "string" ? error.cause : undefined,
					);
					if (error.message === "EXPIRED") {
						disconnected();
						ws.close(1008);
					}
				} else {
					console.error("account_operation_error");
					fail("UNAVAILABLE");
				}
			} finally {
				busy = false;
				if (pending && clients.has(ws)) {
					pending = false;
					queueMicrotask(refresh);
				}
			}
		}
		const tick = setInterval(() => {
			if (clients.has(ws)) void processMessage();
		}, 10000);
		ws.on("message", (raw, binary) => {
			if (!allow()) return ws.close(1008);
			if (binary) return fail("INVALID");
			try {
				const result = accountRequest.safeParse(JSON.parse(raw.toString()));
				if (!result.success) return fail("INVALID");
				void processMessage(result.data);
			} catch {
				fail("INVALID");
			}
		});
		ws.on("error", () => console.warn("socket_error"));
		ws.on("close", () => {
			clearTimeout(timeout);
			clearInterval(tick);
			disconnected();
		});
	});
}
