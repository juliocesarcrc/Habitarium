import { randomUUID } from "node:crypto";
import { difference } from "../../shared/src/sync.js";
import { snapshotPlayer, terrainFor, sourcesFor } from "./world.js";
import type { WebSocket, WebSocketServer } from "ws";
import type { z } from "zod";
import { accountRequest, motionMs } from "../../shared/src/protocol.js";
import { send, rateWindow } from "./transport.js";
import { localMail, recover } from "./recovery.js";
import {
	socialAction,
	contacts,
	digest,
	communityLimit,
	reportPlayer,
	rankings,
	type ChatLine,
	marketPage,
	tradeEggs,
	authenticate,
	colony,
	revoke,
	Refusal,
	visitIdentity,
	readMap,
} from "./accounts.js";
import { cycleMs, SPECIES, type Player } from "./game.js";
import { fish, encounterPercent } from "./config/fishing.config.js";
const errors: Record<string, string> = {
	MAIL_OFF: "Recuperação indisponível neste ambiente.",
	MAIL_FAILED: "Falha no envio. Confira a caixa de testes e tente novamente.",
	TEST_EMAIL: "Use um e-mail de teste, como jogador@minimun.test.",
	INVALID_LINK: "Link inválido, expirado ou já utilizado. Confira o endereço e solicite outro link.",
	FORBIDDEN: "Visita sem autorização válida.",
	AUTH_FAILED:
		"N\u00e3o foi poss\u00edvel entrar ou cadastrar com esses dados.",
	EXPIRED: "Entre novamente.",
	BUSY: "Aguarde a resposta anterior.",
	RATE_LIMIT: "Muitas tentativas. Aguarde um minuto.",
	UNAVAILABLE: "Banco indispon\u00edvel. Tente novamente.",
};

export function attachAccounts(wss: WebSocketServer) {
	const clients = new Map<
		WebSocket,
		{
			inbox: ChatLine[];
			token: string;
			player: Player;
			revision: string;
			refresh: () => void;
			incremental: boolean;
		}
	>();
	let marketVersion = 0;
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
		const hidden = new Set<string>();
		for (const { player } of clients.values())
			if (player.id === viewer)
				for (const item of player.social.blocked ?? []) hidden.add(item.peer);
		for (const { player: p } of clients.values())
			if (
				!p.social.blocked?.some((b) => b.peer === viewer) &&
				!hidden.has(p.id)
			)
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
		const mailEnabled = localMail && ["127.0.0.1:3002", "localhost:3002"].includes(req.headers.host ?? "");
		const canRequestReset = mailEnabled || (localMail && !!process.env.HOMOLOG_LAN_IP &&
			req.headers.host === `${process.env.HOMOLOG_LAN_IP}:3002`);
		const canSetEmail = canRequestReset || (localMail && !!process.env.HOMOLOG_PUBLIC_IP &&
			req.headers.host === `${process.env.HOMOLOG_PUBLIC_IP}:3002`);
		send(ws, { type: "mode", accounts: true, localMail: mailEnabled, canRequestReset, canSetEmail });
		const inbox: ChatLine[] = [];
		let page: number | undefined;
		let seen = -1;
		let nextExpiry = Infinity;
		async function sendMarket() {
			if (page === undefined) return;
			const version = marketVersion;
			const result = await marketPage(page);
			nextExpiry = Math.min(...result.items.map((item) => item.expiresAt));
			send(ws, result);
			seen = version;
		}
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
				if (msg?.type === "setEmail" || msg?.type === "verifyEmail" ||
					msg?.type === "forgotPassword" || msg?.type === "resetPassword") {
					const allowed = msg.type === "setEmail" ? canSetEmail
						: msg.type === "forgotPassword" ? canRequestReset : mailEnabled;
					if (!allowed) throw new Refusal("MAIL_OFF");
					const message = await recover(msg, req.socket.remoteAddress ?? "local", current?.token);
					send(ws, { type: "mailResult", message, operation: msg.type });
					return;
				}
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
				if (
					msg?.type === "chat" ||
					msg?.type === "ranking" ||
					msg?.type === "report"
				) {
					if (!current) throw new Refusal("JOIN_REQUIRED");
					const id = current.player.id;
					communityLimit(id, msg.type);
					if (msg.type === "report") {
						const line = inbox.find((m) => m.id === msg.messageId);
						if (msg.messageId && !line) throw new Refusal("INVALID");
						await reportPlayer(token, id, msg.target, msg.reason, line);
						send(ws, {
							type: "reported",
							message: "Denúncia registrada para revisão.",
						});
						return;
					}
					if (
						(await visitIdentity(token)) !== id ||
						clients.get(ws) !== current
					)
						throw new Refusal("EXPIRED");
					if (msg.type === "ranking") {
						send(ws, { type: "ranking", items: await rankings() });
						return;
					}
					const audience = await contacts(
						id,
						[...clients.values()].map((c) => c.token),
					);
					if (clients.get(ws) !== current) return;
					const line = {
						id: randomUUID(),
						author: id,
						name: current.player.name,
						text: msg.text,
						at: Date.now(),
					};
					for (const [client, peer] of clients) {
						if (!audience.has(digest(peer.token).toString("hex"))) continue;
						peer.inbox.push(line);
						if (peer.inbox.length > 30) peer.inbox.shift();
						send(client, { type: "chat", line });
					}
					return;
				}
				if (msg?.type === "permission" || msg?.type === "visit") {
					const id = await visitIdentity(token);
					if (msg.type === "permission" && msg.allow)
						communityLimit(id, "permission");
					if (
						!current ||
						clients.get(ws) !== current ||
						current.player.id !== id ||
						id === msg.target
					)
						throw new Refusal("FORBIDDEN");
					if (msg.type === "permission") {
						const targets = [...clients.values()]
							.filter((c) => c.player.id === msg.target)
							.map((c) => c.token);
						if (current.player.social.links.some((l) => l.peer === msg.target && l.status === "friend") ||
							!targets.length || !(await contacts(id, targets)).size ||
							clients.get(ws) !== current || ![...clients.values()].some((c) => c.player.id === msg.target))
							throw new Refusal("FORBIDDEN");
						const pair = key(id, msg.target);
						const changed = grants.has(pair) !== msg.allow;
						if (msg.allow) grants.set(pair, ws);
						else grants.delete(pair);
						if (changed)
							for (const [client, peer] of clients) {
								if (peer.player.id === msg.target)
									send(client, {
										type: "notice",
										message: msg.allow
											? `${current.player.name} permitiu sua visita.`
											: `${current.player.name} revogou sua visita.`,
									});
							}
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
					const map = await readMap(token, msg.target, owner?.token);
					if (
						map.id !== msg.target ||
						grants.get(pair) !== host ||
						clients.get(ws) !== current
					)
						throw new Refusal("FORBIDDEN");
					send(ws, {
						type: "visit",
						map: {
							id: map.id,
							name: map.name,
							buildings: map.buildings,
							terrain: terrainFor(map),
							sources: sourcesFor(map),
						},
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
				if (msg?.type === "social") {
					if (!current) throw new Refusal("JOIN_REQUIRED");
					const id = current.player.id,
						cmd = msg.command;
					if (
						cmd.kind === "invite" &&
						![...clients.values()].some((c) => c.player.id === cmd.target)
					)
						throw new Refusal("DENIED", {
							cause: "O jogador saiu. Tente de novo quando estiver online.",
						});
					if (cmd.kind === "friendVisit" && cmd.allow)
						communityLimit(id, "permission");
					if (cmd.kind === "block" || cmd.kind === "unblock")
						communityLimit(id, "block");
					const result = await socialAction(token, id, msg.commandId, cmd);
					if (!result) {
						fail("STALE", "Estado desatualizado. Confira os convites.");
						previous = undefined;
					} else {
						if (cmd.kind === "remove" || cmd.kind === "block" || cmd.kind === "accept") {
							grants.delete(key(id, cmd.target));
							grants.delete(key(cmd.target, id));
							broadcast();
						}
						send(ws, { type: "notice", message: result });
						for (const [client, peer] of clients) {
							if (
								client !== ws &&
								(peer.player.id === id ||
									(cmd.kind !== "read" && peer.player.id === cmd.target))
							)
								peer.refresh();
						}
					}
				}
				if (msg?.type === "market") {
					if (!current || (await visitIdentity(token)) !== current.player.id)
						throw new Refusal("INVALID");
					page = msg.page;
					await sendMarket();
					return;
				}
				if (msg?.type === "eggTrade") {
					if (!current) throw new Refusal("INVALID");
					const result = await tradeEggs(
						token,
						current.player.id,
						msg.commandId,
						msg.deal,
					);
					if (!result) {
						fail("STALE", "Estado desatualizado. Confira seus ovos.");
						previous = undefined;
					} else {
						marketVersion++;
						const seller = msg.deal.kind === "buy" ? msg.deal.seller : null;
						for (const [client, peer] of clients) {
							if (
								peer.player.id === current.player.id ||
								peer.player.id === seller
							) {
								send(client, {
									type: "notice",
									message:
										peer.player.id === seller
											? "Ovo vendido. Confira o histórico."
											: result,
								});
								if (client !== ws) peer.refresh();
							}
						}
					}
				}
				const { player, message, stale, revision } = await colony(
					token,
					msg?.type === "action" ? msg : undefined,
				);
				if (ws.readyState !== 1) return;
				clearTimeout(timeout);
				if (current && clients.get(ws) !== current) return;
				clients.set(ws, {
					inbox,
					token,
					player,
					revision,
					refresh,
					incremental,
				});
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
						fishing: { fish, encounterPercent },
					});
				} else if (previous.revision !== revision) {
					send(ws, { type: "patch", ...difference(previous, next) });
				}
				previous = next;
				if (page !== undefined && (seen !== marketVersion || Date.now() >= nextExpiry))
					await sendMarket();
				if (
					!current ||
					JSON.stringify(current.player.social.blocked) !==
						JSON.stringify(player.social.blocked) ||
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
		let elapsed = 0;
		const tick = setInterval(() => {
			const client = clients.get(ws);
			if (!client) return;
			elapsed += motionMs;
			if (!client.incremental && elapsed < cycleMs) return;
			elapsed = 0;
			void processMessage();
		}, motionMs);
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
