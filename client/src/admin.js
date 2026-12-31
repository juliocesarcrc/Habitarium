const el = (id) => document.getElementById(id);
if (location.port === "3003" && document.title.startsWith("[Homologação]")) {
	document.querySelector('nav a[href="/"]').href = `http://${location.hostname}:3002/`;
}
const actions = {
	seals: "Conceder selos",
	egg: "Conceder ovos",
	creature: "Conceder criaturas",
	suspend: "Suspender conta",
	ban: "Banir conta",
	restore: "Reativar conta",
};
const ledgerNames = {
	opening: "Saldo inicial",
	weekly: "Missão semanal",
	expansion: "Expansão do mapa",
	victory: "Vitória",
	sale: "Venda",
	purchase: "Compra",
	admin: "Crédito administrativo",
};
const filter = { query: "", page: 0 };
const date = (value) => new Date(value).toLocaleString("pt-BR");
let expiry;
let current,
	pending,
	serial = 0;
function message(text, error = false) {
	el("message").textContent = text;
	el("message").hidden = !text;
	el("message").classList.toggle("error", error);
	if (text) window.scrollTo(0, 0);
}
function signOut() {
	clearTimeout(expiry);
	serial++;
	for (const id of [
		"stats",
		"players",
		"history",
		"reports",
		"ledger",
		"balances",
		"name",
		"status",
		"identifier",
		"operator",
		"summary",
		"justification",
	])
		el(id).replaceChildren();
	Object.assign(filter, { query: "", page: 0, colony: undefined });
	el("search").reset();
	current = pending = null;
	el("confirm").close();
	el("dashboard").hidden = el("logout").hidden = true;
	el("login").hidden = false;
	el("action").reset();
	el("login").reset();
}
async function api(route, body) {
	const response = await fetch(`/admin/${route}`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});
	const data = await response.json();
	if (response.status === 401) signOut();
	if (!response.ok) throw Error(data.error);
	return data;
}
function node(tag, text) {
	const item = document.createElement(tag);
	item.textContent = text;
	return item;
}
function metrics(id, entries) {
	el(id).replaceChildren(
		...Object.entries(entries).map(([label, value]) => {
			const row = document.createElement("article");
			row.append(node("small", label), node("strong", value));
			return row;
		}),
	);
}
function entries(id, rows, format) {
	el(id).replaceChildren(
		...rows.map((row) => {
			const line = node("p", format(row));
			line.append(node("time", date(row.created_at)));
			return line;
		}),
	);
	if (!rows.length) el(id).append(node("p", "Nenhum registro."));
}
function choose() {
	const kind = el("kind").value;
	const gift = ["egg", "creature"].includes(kind);
	el("choose").hidden = el("species").disabled = !gift;
	el("amount").hidden = el("quantity").disabled = !gift && kind !== "seals";
	el("quantity").max = gift ? 20 : 10000;
	el("duration").hidden = el("hours").disabled = kind !== "suspend";
	el("hint").textContent = gift
		? "Ovos e criaturas ocupam vagas."
		: kind === "seals"
			? "O crédito ficará registrado no extrato."
			: kind === "restore"
				? "O jogador poderá entrar novamente."
				: "As sessões do jogador serão encerradas.";
}
function render(data) {
	clearTimeout(expiry);
	expiry = setTimeout(
		() => {
			signOut();
			message("Sessão encerrada. Entre novamente.");
		},
		Math.max(0, Date.parse(data.expiresAt) - Date.now()),
	);
	el("login").hidden = true;
	el("dashboard").hidden = el("logout").hidden = false;
	el("operator").textContent = `Administrador · ${data.username}`;
	const t = data.totals;
	metrics("stats", {
		Contas: t.accounts,
		Suspensas: t.suspended,
		Banidas: t.banned,
		Denúncias: t.reports,
		"Saldos divergentes": t.discrepancies,
	});
	current = data.colonies.find((c) => c.id === data.selected);
	filter.colony = current?.id;
	el("prev").disabled = !filter.page;
	el("next").disabled = !data.more;
	el("page").textContent = filter.page + 1;
	el("players").replaceChildren(
		...data.colonies.map((c) => {
			const button = node("button", c.username);
			button.append(
				node(
					"small",
					`${c.status} · Nível ${c.level}${c.reports ? ` · ${c.reports} denúncias` : ""}`,
				),
			);
			button.setAttribute("aria-current", String(c.id === data.selected));
			button.onclick = () => {
				filter.colony = c.id;
				load();
			};
			return button;
		}),
	);
	el("profile").hidden = !current;
	if (!current) {
		el("players").append(node("p", "Nenhuma conta encontrada."));
		return;
	}
	el("name").textContent =
		`${current.name}${current.admin ? " · Administrador" : ""}`;
	el("status").textContent =
		current.status === "Suspensa"
			? `Suspensa até ${date(current.suspended_until)}`
			: current.status;
	el("status").classList.toggle("blocked", current.status !== "Ativa");
	el("identifier").textContent = `@${current.username} · ${current.id}`;
	metrics("balances", {
		Selos: current.seals,
		Criaturas: current.creatures,
		Ovos: current.eggs,
		"Vagas livres":
			current.capacity - current.creatures - current.eggs - current.nests,
	});
	const options = ["seals", "egg", "creature"];
	if (!current.admin) {
		if (current.status === "Ativa") options.push("suspend");
		if (current.status !== "Banida") options.push("ban");
		if (current.status !== "Ativa") options.push("restore");
	}
	el("action").reset();
	el("kind").replaceChildren(...options.map((k) => new Option(actions[k], k)));
	el("species").replaceChildren(
		...data.catalog.map(
			(s) => new Option(`${s.name} · ${s.rarity} · ${s.role}`, s.id),
		),
	);
	choose();
	el("reportTitle").textContent = `Denúncias · ${current.reports}`;
	entries(
		"reports",
		data.reports,
		(r) => `${r.name} · ${r.reason}\n${r.message_text ?? ""}`,
	);
	entries(
		"ledger",
		data.ledger,
		(r) =>
			`${ledgerNames[r.kind]} · ${r.delta > 0 ? "+" : ""}${r.delta} · ${r.reference}`,
	);
	entries("history", data.history, (r) => {
		const info = r.species
			? `${r.quantity} × ${data.catalog.find((s) => s.id === r.species)?.name ?? r.species}`
			: r.kind === "seals"
				? `${r.details.before} → ${r.details.after}`
				: r.details.until
					? `Até ${date(r.details.until)}`
					: r.details.previous;
		return `${r.username} · ${actions[r.kind]} · ${info}\n${r.reason}`;
	});
}
async function load(initial = false) {
	const version = ++serial;
	el("review").disabled = true;
	try {
		const data = await api("data", filter);
		if (version === serial) {
			render(data);
			el("review").disabled = false;
		}
	} catch (e) {
		if (!initial || el("login").hidden) message(e.message, true);
	}
}
el("login").onsubmit = async (e) => {
	e.preventDefault();
	try {
		await api("login", Object.fromEntries(new FormData(e.target)));
		e.target.reset();
		message("");
		await load();
	} catch (e) {
		message(e.message, true);
	}
};
el("logout").onclick = async () => {
	try {
		await api("logout", {});
		signOut();
		message("");
	} catch (e) {
		message(e.message, true);
	}
};
el("refresh").onclick = () => load();
el("prev").onclick = () => {
	filter.page--;
	load();
};
el("next").onclick = () => {
	filter.page++;
	load();
};
el("search").onsubmit = (e) => {
	e.preventDefault();
	Object.assign(filter, {
		query: el("query").value.trim(),
		page: 0,
		colony: undefined,
	});
	load();
};
el("kind").onchange = choose;
el("action").onsubmit = (e) => {
	e.preventDefault();
	if (!current || el("review").disabled) return;
	const kind = el("kind").value;
	pending = {
		kind,
		id: crypto.randomUUID(),
		colony: current.id,
		reason: el("reason").value.trim(),
	};
	const description = [actions[kind], `@${current.username}`];
	if (!el("quantity").disabled) {
		pending.quantity = el("quantity").valueAsNumber;
		description.push(`Quantidade: ${pending.quantity}`);
	}
	if (!el("species").disabled) {
		pending.species = el("species").value;
		description.push(el("species").selectedOptions[0].textContent);
	}
	if (kind === "suspend") {
		pending.hours = el("hours").valueAsNumber;
		description.push(`${pending.hours} horas`);
	}
	el("summary").textContent = description.join("\n");
	el("justification").textContent = pending.reason;
	el("execute").classList.toggle(
		"danger",
		kind === "ban" || kind === "suspend",
	);
	el("confirm").showModal();
};
el("cancel").onclick = () => el("confirm").close();
el("execute").onclick = async () => {
	if (!pending) return;
	el("execute").disabled = true;
	el("review").disabled = true;
	try {
		await api("action", pending);
		message("Ação registrada com sucesso.");
		await load();
	} catch (e) {
		message(e.message, true);
		el("review").disabled = false;
	} finally {
		pending = null;
		el("confirm").close();
		el("execute").disabled = false;
	}
};
load(true);
