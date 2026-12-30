import { merge } from "../../shared/src/sync.js";
import { version as v } from "../../shared/src/version.js";
import type { SocialCommand, Deal, Action } from "../../shared/src/protocol.js";
function element<T extends HTMLElement>(selector: string) {
	const el = document.querySelector<T>(selector);
	if (!el) throw Error(selector);
	return el;
}
export function connect(receive: (data: unknown) => void) {
	const status = element("#connection"),
		form = element<HTMLFormElement>("#auth"),
		main = element("main"),
		logout = element("#logout"),
		feedback = element("#feedback");
	let socket: WebSocket;
	let commandId = 1,
		retries = 0;
	let ready = false,
		accounts = false;
	function send(data: object) {
		if (socket.readyState === WebSocket.OPEN)
			socket.send(JSON.stringify({ v, ...data }));
	}
	form.onsubmit = (event) => {
		event.preventDefault();
		const type = (event.submitter as HTMLButtonElement)?.value ?? "login";
		send({
			type,
			incremental: true,
			...Object.fromEntries(new FormData(form)),
		});
		element<HTMLInputElement>("#auth input[type=password]").value = "";
	};
	logout.onclick = () => send({ type: "logout" });
	function open() {
		let previous: Parameters<typeof merge>[0] | undefined;
		socket = new WebSocket(
			(location.protocol === "https:" ? "wss://" : "ws://") + location.host,
		);
		const active = socket;
		let recovery: number | undefined;
		function guest() {
			const name = sessionStorage.getItem("name");
			if (name) return joinGuest(name);
			const dialog = element<HTMLDialogElement>("#guest-dialog");
			const input = element<HTMLInputElement>("#guest-name");
			dialog.onclose = () => {
				if (socket !== active || active.readyState !== WebSocket.OPEN) return;
				const value = dialog.returnValue === "join" ? input.value.trim() : "";
				joinGuest(value.slice(0, 18) || "Explorador");
			};
			if (!dialog.open) dialog.showModal();
		}
		function joinGuest(name: string) {
			sessionStorage.setItem("name", name);
			send({
				type: "join",
				name,
				token: sessionStorage.getItem("session") || undefined,
			});
		}
		socket.onmessage = (event) => {
			if (socket !== active) return;
			const msg = JSON.parse(event.data);
			if (msg.v !== v) return;
			if (msg.type === "mode") {
				accounts = msg.accounts;
				if (!accounts) return guest();
				const token = sessionStorage.getItem("account");
				if (token) send({ type: "resume", token, incremental: true });
				else {
					form.hidden = false;
					status.textContent = "Entre na sua conta";
				}
				return;
			}
			if (msg.type === "logout" || msg.code === "EXPIRED") {
				sessionStorage.removeItem(accounts ? "account" : "session");
				if (accounts) {
					location.reload();
					return;
				}
				guest();
				return;
			}
			if (msg.type === "welcome")
				sessionStorage.setItem(accounts ? "account" : "session", msg.token);
			if (msg.type === "patch") {
				const next = previous && merge(previous, msg);
				if (!next) {
					if (recovery === undefined) {
						ready = false;
						status.textContent = "Sincronizando...";
						send({ type: "sync" });
						recovery = window.setTimeout(() => active.close(), 5000);
					}
					return;
				}
				if (recovery !== undefined || next === previous) return;
				previous = next;
				commandId = next.player.nextCommand;
				receive({ type: "update", player: next.player });
				return;
			}
			if (msg.type === "state") {
				if (previous && BigInt(previous.revision) > BigInt(msg.revision))
					return;
				if (accounts) previous = { revision: msg.revision, player: msg.player };
				commandId = msg.player.nextCommand;
				window.clearTimeout(recovery);
				recovery = undefined;
				retries = 0;
				ready = true;
				form.reset();
				form.hidden = true;
				logout.hidden = !accounts;
				main.hidden = false;
				status.textContent = accounts
					? "Conta conectada"
					: "Convidado · dados temporários";
				status.classList.add("online");
			}
			if (!ready && msg.code === "UNAVAILABLE") {
				active.close();
				return;
			}
			if (msg.type === "error" && !ready) {
				feedback.textContent = msg.message;
				status.textContent = msg.message;
			}
			receive(msg);
		};
		socket.onclose = () => {
			window.clearTimeout(recovery);
			if (socket !== active) return;
			ready = false;
			receive({ type: "offline" });
			status.textContent = "Reconectando…";
			status.classList.remove("online");
			setTimeout(
				open,
				Math.min(15000, 500 * 2 ** Math.min(retries++, 5)) +
					Math.random() * 300,
			);
		};
	}
	open();
	return {
		ranking() {
			if (ready && accounts) send({ type: "ranking" });
		},
		chat(text: string) {
			if (ready && accounts) send({ type: "chat", text });
		},
		report(target: string, reason: string, messageId?: string) {
			if (ready && accounts)
				send({ type: "report", target, reason, messageId });
		},
		social(command: SocialCommand) {
			if (ready && accounts) send({ type: "social", command, commandId });
			else receive({ message: "Conecte uma conta para gerenciar amizades." });
		},
		market(page: number) {
			if (ready && accounts) send({ type: "market", page });
		},
		eggTrade(deal: Deal) {
			if (ready && accounts) send({ type: "eggTrade", deal, commandId });
			else receive({ message: "Conecte uma conta para trocar ovos." });
		},
		visit(target: string) {
			if (ready && accounts) send({ type: "visit", target });
		},
		permission(target: string, allow: boolean) {
			if (ready && accounts) send({ type: "permission", target, allow });
		},
		sendAction(action: Action) {
			if (ready) send({ type: "action", commandId, action });
			else receive({ message: "Sem conexão." });
		},
	};
}
