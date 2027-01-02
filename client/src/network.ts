import { merge } from "../../shared/src/sync.js";
import { version as v } from "../../shared/src/version.js";
import type { SocialCommand, Deal, Action } from "../../shared/src/protocol.js";
function element<T extends HTMLElement>(selector: string) {
	const el = document.querySelector<T>(selector);
	if (!el) throw Error(selector);
	return el;
}
function mailControls(send: (data: object) => void) {
	const dialog = element<HTMLDialogElement>("#mail-dialog");
	const form = element<HTMLFormElement>("#mail-form");
	const address = element<HTMLInputElement>("#mail-address");
	const password = element<HTMLInputElement>("#mail-password");
	const confirm = element<HTMLInputElement>("#mail-confirm");
	const submit = element<HTMLButtonElement>("#mail-submit");
	const result = element("#mail-result");
	const settings = element("#mail-settings");
	const forgot = element("#forgot-password");
	let link = /^#(verify|reset)=([a-f0-9]{64})$/.exec(location.hash);
	if (link) history.replaceState(null, "", location.pathname + location.search);
	let enabled = false;
	let canSetEmail = false;
	const titles = {
		setEmail: "Cadastrar ou alterar e-mail",
		forgotPassword: "Recuperar senha",
		verifyEmail: "Confirmar e-mail",
		resetPassword: "Criar nova senha",
	};
	let operation: keyof typeof titles;
	function show(type: keyof typeof titles) {
		operation = type;
		form.reset();
		result.textContent = "";
		const email = type === "setEmail" || type === "forgotPassword";
		const reset = type === "resetPassword";
		element("#mail-title").textContent = titles[type];
		element("#mail-help").textContent = !enabled && type === "setEmail"
			? "Use um endereço de teste terminado em .test e a senha atual. Confirme o novo endereço em até 15 minutos no Mailpit do computador que executa o jogo. A caixa de testes é compartilhada."
			: !enabled && type === "forgotPassword"
			? "Informe o endereço .test já confirmado. Para concluir, abra o link no Mailpit do computador que executa o jogo."
			: email
			? "Use um endereço terminado em .test. A caixa local é compartilhada neste computador. Use apenas contas de teste."
			: reset ? "Ao salvar, as sessões do jogo e do painel serão encerradas."
			: "Confirme somente se você solicitou o cadastro deste endereço.";
		element("#mail-inbox").hidden = !email || !enabled;
		element("#mail-address-label").hidden = address.disabled = !email;
		element("#mail-password-label").hidden = password.disabled = !reset && type !== "setEmail";
		element("#mail-password-title").textContent = reset ? "Nova senha" : "Senha atual";
		password.autocomplete = reset ? "new-password" : "current-password";
		element("#mail-confirm-label").hidden = confirm.disabled = !reset;
		submit.textContent = email ? "Enviar link" : reset ? "Salvar senha" : "Confirmar e-mail";
		submit.hidden = submit.disabled = false;
		dialog.showModal();
	}
	forgot.onclick = () => show("forgotPassword");
	settings.onclick = () => show("setEmail");
	element("#mail-close").onclick = () => dialog.close();
	dialog.onclose = () => {
		form.reset();
		link = null;
	};
	form.onsubmit = (event) => {
		event.preventDefault();
		if (!confirm.disabled && password.value !== confirm.value) {
			result.textContent = "As senhas precisam ser iguais.";
			return;
		}
		if (!address.disabled && !address.value.toLowerCase().endsWith(".test")) {
			result.textContent = "Use um endereço terminado em .test.";
			return;
		}
		submit.disabled = true;
		result.textContent = "Aguarde…";
		send({ type: operation, email: address.disabled ? undefined : address.value,
			password: password.disabled ? undefined : password.value, token: link?.[2] });
		password.value = confirm.value = "";
	};
	return {
		mode(active: boolean, canRequestReset: boolean, allowSetEmail: boolean) {
			enabled = active;
			canSetEmail = enabled || allowSetEmail;
			forgot.hidden = !canRequestReset && !enabled;
			element("#mail-hint").hidden = !enabled;
			if (enabled && link && !dialog.open) show(link[1] === "verify" ? "verifyEmail" : "resetPassword");
		},
		online() { settings.hidden = !canSetEmail; },
		respond(message: string, success = false) {
			if (!dialog.open) return false;
			result.textContent = message;
			submit.disabled = false;
			if (success) {
				submit.hidden = true;
				link = null;
				for (const input of [address, password, confirm]) input.disabled = true;
				element("#mail-close").focus();
			}
			return true;
		},
	};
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
		if (socket.readyState !== WebSocket.OPEN) return false;
		socket.send(JSON.stringify({ v, ...data }));
		return true;
	}
	const mail = mailControls(send);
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
				mail.mode(msg.localMail === true, msg.canRequestReset === true, msg.canSetEmail === true);
				const token = sessionStorage.getItem("account");
				if (token) send({ type: "resume", token, incremental: true });
				else {
					form.hidden = false;
					status.textContent = "Entre na sua conta";
				}
				return;
			}
			if (msg.type === "mailResult") {
				mail.respond(msg.message, true);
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
			if (msg.type === "error" && mail.respond(msg.message)) return;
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
				mail.online();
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
			mail.respond("Conexão interrompida. Aguarde a reconexão e tente novamente.");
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
			if (ready && send({ type: "action", commandId, action })) return true;
			receive({ message: "Sem conexão." });
			return false;
		},
	};
}
