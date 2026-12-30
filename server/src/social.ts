import { randomUUID } from "node:crypto";
import type { SocialCommand } from "../../shared/src/protocol.js";
type Link = {
	id: string;
	peer: string;
	name: string;
	status: "incoming" | "outgoing" | "friend";
	allowed?: boolean;
	canVisit?: boolean;
};
type Alert = { id: string; text: string; at: number; read: boolean };
type Invitation = { peer: string; at: number };
export function emptySocial() {
	return {
		links: [] as Link[],
		blocked: [] as { peer: string; name: string }[],
		notifications: [] as Alert[],
		recent: [] as Invitation[],
	};
}
type Social = ReturnType<typeof emptySocial>;
type Side = { id: string; name: string; social: Social };
export function notify(s: Social, text: string, at: number) {
	s.notifications.unshift({ id: randomUUID(), text, at, read: false });
	s.notifications = s.notifications.slice(0, 30);
}
const count = (s: Social, status: Link["status"]) =>
	s.links.filter((l) => l.status === status).length;
export function changeSocial(
	a: Side,
	b: Side | undefined,
	cmd: SocialCommand,
	now: number,
) {
	const own = a.social;
	if (cmd.kind === "read") {
		const first = own.notifications.findIndex((n) => n.id === cmd.through);
		if (first < 0) return null;
		for (const item of own.notifications.slice(first)) item.read = true;
		return "Notificações lidas.";
	}
	if (!b || b.id !== cmd.target || a.id === b.id) return null;
	const peer = b.social;
	const left = own.links.find((l) => l.peer === b.id),
		right = peer.links.find((l) => l.peer === a.id);
	own.blocked ??= [];
	const blocked = own.blocked.some((x) => x.peer === b.id);
	if (cmd.kind === "unblock") {
		if (!blocked) return null;
		own.blocked = own.blocked.filter((x) => x.peer !== b.id);
		return "Jogador desbloqueado.";
	}
	if (blocked) return null;
	if (cmd.kind === "block") {
		if (own.blocked.length >= 200) return null;
		own.blocked.push({ peer: b.id, name: b.name });
		own.links = own.links.filter((l) => l.peer !== b.id);
		peer.links = peer.links.filter((l) => l.peer !== a.id);
		return "Jogador bloqueado.";
	}
	if (peer.blocked?.some((x) => x.peer === a.id)) return null;
	if (cmd.kind === "invite") {
		if (
			left ||
			right ||
			count(own, "outgoing") >= 20 ||
			count(peer, "incoming") >= 20 ||
			count(own, "friend") >= 100 ||
			count(peer, "friend") >= 100
		)
			return null;
		const recent = own.recent.filter((entry) => now - entry.at < 600000);
		if (
			recent.length >= 10 ||
			recent.some((entry) => entry.peer === b.id && now - entry.at < 60000)
		)
			return null;
		own.recent = [...recent, { peer: b.id, at: now }];
		const id = randomUUID();
		own.links.push({ id, peer: b.id, name: b.name, status: "outgoing" });
		peer.links.push({ id, peer: a.id, name: a.name, status: "incoming" });
		notify(peer, `${a.name} enviou um convite de amizade.`, now);
		return "Convite enviado.";
	}
	if (
		!("link" in cmd) ||
		!left ||
		!right ||
		left.id !== cmd.link ||
		right.id !== cmd.link
	)
		return null;
	if (cmd.kind === "friendVisit") {
		if (left.status !== "friend" || right.status !== "friend") return null;
		if (!!left.allowed === cmd.allow) return null;
		left.allowed = right.canVisit = cmd.allow;
		notify(peer, cmd.allow
			? `${a.name} permitiu sua visita, inclusive offline.`
			: `${a.name} revogou sua visita.`, now);
		return cmd.allow ? "Visita permitida até você revogar." : "Visita revogada.";
	}
	if (cmd.kind === "accept" || cmd.kind === "decline") {
		if (left.status !== "incoming" || right.status !== "outgoing") return null;
		if (cmd.kind === "accept") {
			if (count(own, "friend") >= 100 || count(peer, "friend") >= 100)
				return null;
			left.status = right.status = "friend";
			notify(peer, `${a.name} aceitou seu convite de amizade.`, now);
			notify(own, `Você e ${b.name} agora são amigos.`, now);
			return "Convite aceito.";
		}
		notify(peer, `${a.name} recusou seu convite de amizade.`, now);
	} else if (cmd.kind === "cancel") {
		if (left.status !== "outgoing" || right.status !== "incoming") return null;
		notify(peer, `${a.name} cancelou o convite de amizade.`, now);
	} else {
		if (left.status !== "friend" || right.status !== "friend") return null;
		notify(peer, `A amizade com ${a.name} foi encerrada.`, now);
	}
	own.links = own.links.filter((l) => l !== left);
	peer.links = peer.links.filter((l) => l !== right);
	return cmd.kind === "remove"
		? "Amizade encerrada."
		: cmd.kind === "cancel"
			? "Convite cancelado."
			: "Convite recusado.";
}
