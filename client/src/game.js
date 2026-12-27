import { connect } from "./network.js";
const canvas = document.getElementById("world");
const ctx = canvas.getContext("2d");
const TILE_W = 64,
	TILE_H = 32,
	COLS = 14,
	ROWS = 14;
const mapOrigin = { x: canvas.width / 2, y: 78 };
const icons = {
	centro: "⌂",
	casa: "⌂",
	deposito: "▤",
	laboratorio: "⚗",
	torre: "♜",
};
const speciesEmoji = {
	lumifox: "🦊",
	mossling: "🌿",
	aquafin: "🐟",
	embercub: "🐾",
	crystowl: "🦉",
	starwhisp: "✨",
};
let workerId = null;
let selected = null,
	moving = false;
let state = null,
	speciesData = {},
	world = { players: [] },
	tool = "select";
const { sendAction, visit, permission } = connect((msg) => {
	if (msg.type === "state" || msg.type === "update") {
		state = { eggs: [], sources: [], ...msg.player };
		if (msg.world) world = msg.world;
		if (msg.species) speciesData = msg.species;
		// O mapa não depende da disponibilidade dos painéis de tarefas ou genética.
		workerId ??= state.creatures.find((c) => c.role === "trabalhador")?.id;
		draw();
		renderSelection();
		renderUI();
	}
	if (msg.type === "world") {
		world = msg.world;
		renderPlayers();
	}
	if (msg.type === "visit") {
		const dialog = document.getElementById("visit");
		dialog.dataset.owner = msg.map.id;
		document.getElementById("visit-title").textContent =
			`${msg.map.name} - somente leitura`;
		drawMap(document.getElementById("visit-map").getContext("2d"), msg.map);
		dialog.showModal();
	}
	if (msg.type === "offline") document.getElementById("visit").close();
	if (msg.message) notice(msg.message);
});
function notice(text) {
	document.getElementById("notice").textContent = text;
}
function iso(x, y) {
	return {
		x: mapOrigin.x + ((x - y) * TILE_W) / 2,
		y: mapOrigin.y + ((x + y) * TILE_H) / 2,
	};
}
function tileAt(px, py) {
	const dx = (px - mapOrigin.x) / (TILE_W / 2),
		dy = (py - mapOrigin.y) / (TILE_H / 2);
	const x = Math.floor((dx + dy) / 2),
		y = Math.floor((dy - dx) / 2);
	return { x, y };
}
function polygon(ctx, points, fill, stroke = "#ffffff55") {
	ctx.beginPath();
	points.forEach((p, i) => {
		if (i) ctx.lineTo(p.x, p.y);
		else ctx.moveTo(p.x, p.y);
	});
	ctx.closePath();
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.strokeStyle = stroke;
	ctx.stroke();
}
function drawTile(ctx, map, x, y) {
	const p = iso(x, y);
	polygon(
		ctx,
		[
			{ x: p.x, y: p.y },
			{ x: p.x + TILE_W / 2, y: p.y + TILE_H / 2 },
			{ x: p.x, y: p.y + TILE_H },
			{ x: p.x - TILE_W / 2, y: p.y + TILE_H / 2 },
		],
		map === state && selected?.x === x && selected.y === y
			? "#ffd46b"
			: ({ water: "#76b9da", rock: "#91979d" }[map.terrain[y][x]] ??
					((x + y) % 2 ? "#b9d8a9" : "#c5dfb3")),
	);
}
function drawBuilding(ctx, b) {
	const p = iso(b.x, b.y),
		h = b.type === "centro" ? 52 : b.type === "laboratorio" ? 43 : 35;
	const color =
		{
			centro: "#d7a85d",
			casa: "#d88c75",
			deposito: "#9bafaa",
			laboratorio: "#9a83c9",
			torre: "#8295a6",
		}[b.type] || "#b6a";
	polygon(
		ctx,
		[
			{ x: p.x, y: p.y + TILE_H / 2 - h },
			{ x: p.x + 22, y: p.y + TILE_H / 2 - h + 13 },
			{ x: p.x, y: p.y + TILE_H / 2 - h + 26 },
			{ x: p.x - 22, y: p.y + TILE_H / 2 - h + 13 },
		],
		color,
	);
	polygon(
		ctx,
		[
			{ x: p.x - 22, y: p.y + TILE_H / 2 - h + 13 },
			{ x: p.x, y: p.y + TILE_H / 2 - h + 26 },
			{ x: p.x, y: p.y + TILE_H / 2 + 14 },
			{ x: p.x - 22, y: p.y + TILE_H / 2 + 1 },
		],
		"#a96f55",
	);
	polygon(
		ctx,
		[
			{ x: p.x + 22, y: p.y + TILE_H / 2 - h + 13 },
			{ x: p.x, y: p.y + TILE_H / 2 - h + 26 },
			{ x: p.x, y: p.y + TILE_H / 2 + 14 },
			{ x: p.x + 22, y: p.y + TILE_H / 2 + 1 },
		],
		"#805e54",
	);
	ctx.fillStyle = "#fff";
	ctx.font = "bold 18px Nunito";
	ctx.textAlign = "center";
	ctx.fillText(icons[b.type] || "⌂", p.x, p.y + TILE_H / 2 - 4);
}
function drawMap(ctx, map) {
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	for (let s = 0; s < COLS + ROWS - 1; s++)
		for (let x = 0; x < COLS; x++) {
			const y = s - x;
			if (y >= 0 && y < ROWS) drawTile(ctx, map, x, y);
		}
	for (const source of map.sources ?? []) {
		const p = iso(source.x, source.y);
		if(source.resource==="cristal"){
ctx.fillStyle=map.mine?.stock?"#7439bd":"#675f70";
ctx.beginPath();
ctx.moveTo(p.x,p.y+1);
ctx.lineTo(p.x+17,p.y+15);
ctx.lineTo(p.x,p.y+29);
ctx.lineTo(p.x-17,p.y+15);
ctx.closePath();
ctx.fill();
ctx.fillStyle="#fff";
ctx.font="bold 14px sans-serif";
ctx.textAlign="center";
ctx.fillText("C",p.x,p.y+20);
continue;
}
ctx.font = "bold 13px sans-serif";
		ctx.fillStyle = "#203b4a";
		ctx.textAlign = "center";
		ctx.fillText(
			{ madeira: "M", pedra: "P", agua: "A", polen: "F" }[source.resource],
			p.x,
			p.y + 20,
		);
	}
	map.buildings
		.slice()
		.sort((a, b) => a.x + a.y - (b.x + b.y))
		.forEach((b) => {
			drawBuilding(ctx, b);
		});
}
function draw() {
	if (!state) return;
	drawMap(ctx, state);
	state.creatures.forEach((c) => {
		if (!c.position) return;
		const p = iso(c.position.x, c.position.y);
		if (c.id === workerId) {
			ctx.beginPath();
			ctx.arc(p.x, p.y + 7, 13, 0, 2 * Math.PI);
			ctx.strokeStyle = "#205438";
			ctx.lineWidth = 2;
			ctx.stroke();
			ctx.lineWidth = 1;
		}
		const meta = speciesData[c.species] || { color: "#83b99a" };
		ctx.fillStyle = meta.color;
		ctx.beginPath();
		ctx.arc(p.x, p.y + 7, 10, 0, Math.PI * 2);
		ctx.fill();
		ctx.font = "16px sans-serif";
		ctx.textAlign = "center";
		ctx.fillText(speciesEmoji[c.species] || "✦", p.x, p.y + 2);
	});
}
function renderUI() {
	if (!state) return;
	renderExpedition();
	renderProgression();
	document.getElementById("level").textContent =
		`NÍVEL ${state.level} · ${state.xp} XP`;
	const labels = {
		madeira: ["🪵", "Madeira"],
		pedra: ["🪨", "Pedra"],
		agua: ["💧", "Água"],
		polen: ["🌼", "Pólen"],
		cristal: ["💎", "Cristal"],
	};
	document.getElementById("resources").innerHTML = Object.entries(labels)
		.map(
			([k, v]) =>
				`<div class="resource"><span>${v[0]}</span>${v[1]}: ${state.resources[k] || 0}/${state.capacity}</div>`,
		)
		.join("");
	document.getElementById("creature-count").textContent =
		`${state.creatures.length + state.eggs.length}/${state.housing ?? "?"}`;
	const hasWorkers = state.creatures.every((c) => c.position);
	const hasGenetics =
		!!state.genetics &&
		Array.isArray(state.discoveries) &&
		state.creatures.every((c) => c.genes);
	element("compatibility").hidden =
		hasWorkers && hasGenetics && !!state.progression && !!state.expedition;
	element("worker-panel").hidden = !hasWorkers;
	element("breeding-panel").hidden = !hasGenetics;
	element("discovery-count").parentElement.hidden = !hasGenetics;
	if (hasWorkers) renderWorkers();
	renderPlayers();
	if (!hasGenetics) return;
	const options = state.creatures
		.map((c, i) => {
			const s = speciesData[c.species] || {};
			return `<option value="${c.id}">${s.name || c.species} #${i + 1} (${c.role})</option>`;
		})
		.join("");
	const a = document.getElementById("parent-a"),
		b = document.getElementById("parent-b"),
		oldA = a.value,
		oldB = b.value;
	a.innerHTML = options;
	b.innerHTML = options;
	if ([...a.options].some((o) => o.value === oldA)) a.value = oldA;
	if ([...b.options].some((o) => o.value === oldB)) b.value = oldB;
	else b.selectedIndex = 1;
	showChances();
	renderBestiary();
}
function renderPlayers() {
	const dialog = document.getElementById("visit");
	if (
		dialog.open &&
		!world.players.some((p) => p.id === dialog.dataset.owner && p.canVisit)
	)
		dialog.close();
	document.getElementById("players").replaceChildren(
		...world.players.map((p) => {
			const row = document.createElement("div"),
				label = document.createElement("span"),
				status = document.createElement("em");
			row.className = "player";
			label.textContent = p.name + (p.id === state?.id ? " (voc\u00ea)" : "");
			status.textContent = `online - Nv. ${p.level}`;
			row.append(label, status);
			if (state && p.id !== state.id && typeof p.allowed === "boolean") {
				const access = document.createElement("button");
				access.textContent = p.allowed ? "Revogar" : "Permitir visita";
				access.onclick = () => permission(p.id, !p.allowed);
				row.append(access);
				if (p.canVisit) {
					const enter = document.createElement("button");
					enter.textContent = "Visitar";
					enter.onclick = () => visit(p.id);
					row.append(enter);
				}
			}
			return row;
		}),
	);
}
canvas.addEventListener("click", (e) => {
	if (!state) return;
	const rect = canvas.getBoundingClientRect(),
		px = ((e.clientX - rect.left) * canvas.width) / rect.width,
		py = ((e.clientY - rect.top) * canvas.height) / rect.height;
	const t = tileAt(px, py);
	if (t.x < 0 || t.y < 0 || t.x >= COLS || t.y >= ROWS) return;
	if (moving && selected) {
		sendAction({ type: "move", ...selected, toX: t.x, toY: t.y });
		moving = false;
	} else if (tool !== "select") {
		sendAction({ type: "build", x: t.x, y: t.y, building: tool });
	}
	selected = t;
	renderSelection();
	draw();
});
document.querySelectorAll("[data-tool]").forEach((btn) => {
	btn.addEventListener("click", () => {
		tool = btn.dataset.tool;
		moving = false;
		selected = null;
		if (state) {
			renderSelection();
			draw();
		}
		document.querySelectorAll("[data-tool]").forEach((b) => {
			b.classList.toggle("active", b === btn);
		});
		notice(
			tool === "select"
				? "Modo de seleção."
				: `Selecione um quadrado vazio para construir: ${tool}.`,
		);
	});
});
document
	.getElementById("collect")
	.addEventListener("click", () => sendAction({ type: "collect" }));
document.getElementById("fuse").addEventListener("click", () => {
	sendAction({
		type: "fuse",
		first: document.getElementById("parent-a").value,
		second: document.getElementById("parent-b").value,
	});
});

const element = (id) => document.getElementById(id);
function price(cost) {
	if (!Object.values(cost).some(Boolean)) return "Sem custo";
	return Object.entries(cost)
		.map(([resource, amount]) => `${amount} ${resource}`)
		.join(" · ");
}
function renderSelection() {
	for (const [type, cost] of Object.entries(state.costs)) {
		document.querySelector(`[data-tool="${type}"] small`).textContent =
			price(cost);
	}
	const building =
		selected &&
		state.buildings.find((b) => b.x === selected.x && b.y === selected.y);
	element("building-actions").hidden =
		!building || building.type === "centro" || moving;
	if (!selected) {
		element("tile").textContent =
			"M madeira · P pedra · A água · F flores de pólen"+(state.mine?" · C cristais":"");
		return;
	}
	const { x, y } = selected;
	const source = state.sources.find((s) => s.x === x && s.y === y);
	const label = building
		? `${building.type} · nível ${building.level}`
		: source
			? source.resource==="cristal"?`Mina de cristais · ${state.mine.stock}/${state.mining.capacity}`:`Coleta de ${source.resource}`
			: { grass: "Grama", water: "Água", rock: "Rocha" }[state.terrain[y][x]];
	element("tile").textContent = `(${x}, ${y}) ${label}`;
	if (building) {
		element("upgrade").disabled = !building.upgrade;
		element("upgrade").textContent = building.upgrade
			? `Melhorar · ${price(building.upgrade)}`
			: "Nível máximo";
	}
}
element("move").onclick = () => {
	moving = true;
	tool = "select";
	document.querySelectorAll("[data-tool]").forEach((btn) => {
		btn.classList.toggle("active", btn.dataset.tool === "select");
	});
	notice("Toque na grama livre para mover. Selecionar cancela.");
	renderSelection();
};
element("upgrade").onclick = () => sendAction({ type: "upgrade", ...selected });
element("remove").onclick = () => {
	if (confirm("Remover esta construção sem reembolso?"))
		sendAction({ type: "remove", ...selected });
};
const viewport = canvas.parentElement;
let zoom = 1;
function changeZoom(value) {
	const x =
		(viewport.scrollLeft + viewport.clientWidth / 2) / canvas.clientWidth;
	const y =
		(viewport.scrollTop + viewport.clientHeight / 2) / canvas.clientHeight;
	zoom = Math.max(1, Math.min(4, value));
	canvas.style.width = `${zoom * 100}%`;
	viewport.scrollLeft = x * canvas.clientWidth - viewport.clientWidth / 2;
	viewport.scrollTop = y * canvas.clientHeight - viewport.clientHeight / 2;
	element("reset").textContent = `${zoom * 100}% · ajustar`;
}
element("in").onclick = () => changeZoom(zoom + 0.5);
element("out").onclick = () => changeZoom(zoom - 0.5);
element("reset").onclick = () => changeZoom(1);

const activities = {
	mining:"Minerando",depleted:"Aguardando regeneração",idle: "Livre",
	walking: "A caminho",
	carrying: "Transportando",
	blocked: "Sem caminho",
	resting: "Descansando",
	full: "Estoque cheio",
};
function renderWorkers() {
	const mine=state.mine, config=state.mining;
element("task").querySelector('[value="cristal"]').disabled=!mine;
element("mine-info").hidden=!mine;
if(mine){
const regen=mine.stock<config.capacity?` · +${config.regenerationAmount} em até ${(config.regenerationCycles-mine.elapsed)*10}s`:"";
element("mine-info").textContent=`Mina C (${mine.x}, ${mine.y}) · ${mine.stock}/${config.capacity} cristais${regen} · Extração de até ${config.load} em ${config.extractionCycles*10}s, fora o trajeto.`;
}
const list = element("creatures");
	const active =
		state.creatures.find((c) => c.id === workerId) ??
		state.creatures.find((c) => c.role === "trabalhador");
	workerId = active?.id;
	list.replaceChildren(
		...state.creatures.map((c, i) => {
			const row = document.createElement("button");
			row.className = "creature";
			row.disabled = c.role !== "trabalhador";
			row.setAttribute("aria-pressed", String(c.id === workerId));
			const label = document.createElement("span"),
				info = document.createElement("small");
			label.textContent = `${speciesEmoji[c.species]} ${speciesData[c.species].name} #${i + 1} · N${c.level}`;
			info.textContent = `${c.role} · ${activities[c.activity]} · Energia ${c.energy}${c.cargo ? ` · ${c.cargo.amount} ${c.cargo.resource}` : c.task ? ` · ${c.task}` : ""}`;
			label.append(info);
			row.append(label);
			row.onclick = () => {
				workerId = c.id;
				renderProgression();
				renderWorkers();
				draw();
			};
			return row;
		}),
	);
	element("task-label").textContent = active
		? `Tarefa de ${speciesData[active.species].name} #${state.creatures.indexOf(active) + 1}`
		: "Sem trabalhador";
	element("task").disabled = !active;
	element("task").value = active?.task ?? "";
}
element("task").onchange = (event) => {
	sendAction({
		type: "assign",
		creature: workerId,
		task: event.target.value || null,
	});
	renderWorkers();
};

function showChances() {
	const a = state.creatures.find((c) => c.id === element("parent-a").value);
	const b = state.creatures.find((c) => c.id === element("parent-b").value);
	const { rules, recipes, fusionCost } = state.genetics;
	const format = (n) => `${((100 * n) / rules.scale).toLocaleString("pt-BR")}%`;
	if (!a || !b) {
		element("breed").disabled = true;
		element("fuse").disabled = true;
		element("odds").textContent = "São necessários dois indivíduos.";
		return;
	}
	const pair = [a.species, b.species].sort().join("+");
	const weights = recipes[pair];
	const distinct = a.id !== b.id;
	const free = state.creatures.length + state.eggs.length < state.housing;
	const hasLab =
		!rules.requiredBuilding ||
		state.buildings.some((row) => row.type === rules.requiredBuilding);
	const canBreed =
		distinct && (!rules.breeder || [a.role, b.role].includes(rules.breeder));
	const describe = ([key, n]) =>
		`${speciesData[key].name} (${speciesData[key].rarity}) ${format(n)}`;
	const odds = weights
		? Object.entries(weights).map(describe).join(" · ")
		: "Par sem receita";
	element("odds").textContent = distinct
		? `Fusão — ${odds}. Ovo — ${canBreed ? (a.species === b.species ? "100% da espécie dos pais" : `${format(rules.firstSpecies)} de ${speciesData[a.species].name} e ${format(rules.scale - rules.firstSpecies)} de ${speciesData[b.species].name}`) : `selecione um ${rules.breeder}`}. Mutação por gene — ${format(rules.mutation)}.`
		: "Selecione dois indivíduos diferentes.";
	element("breed").disabled = !canBreed || !free;
	element("breed").textContent =
		`Incubar (${rules.incubationMs / 1000}s) · ${price(rules.eggCost)}`;
	element("fuse").disabled = !distinct || !free || !hasLab || !weights;
	if (!hasLab)
		element("odds").textContent += ` A fusão exige ${rules.requiredBuilding}.`;
	element("fuse").textContent = `Fundir · ${price(fusionCost)}`;
	element("egg-status").textContent = [
		...state.eggs.map(
			(egg, i) =>
				`Ovo ${i + 1} · previsto para ${new Date(egg.readyAt).toLocaleTimeString("pt-BR")}`,
		),
		free ? "" : "Sem vagas. Construa ou melhore uma casa.",
	].join(" ");
}
for (const id of ["parent-a", "parent-b"]) element(id).onchange = showChances;
element("breed").onclick = () =>
	sendAction({
		type: "breed",
		first: element("parent-a").value,
		second: element("parent-b").value,
	});

function renderBestiary() {
	element("discovery-count").textContent =
		`Bestiário · ${state.discoveries.length}/${Object.keys(speciesData).length} espécies`;
	const labels = new Map(
		state.creatures.map((c, i) => [
			c.id,
			`#${i + 1} ${speciesData[c.species].name}`,
		]),
	);
	element("bestiary").replaceChildren(
		...state.creatures.map((c) => {
			const row = document.createElement("article"),
				title = document.createElement("strong"),
				info = document.createElement("p");
			title.textContent = `${labels.get(c.id)} · ${speciesData[c.species].rarity}`;
			info.textContent = `Afinidade ${c.genes[0]} · Forma ${c.genes[1]}`;
			row.append(title, info);
			if (c.origin) {
				const o = c.origin;
				const line = document.createElement("p");
				const changes = o.mutations.map((i) => state.genetics.rules.loci[i]);
				line.textContent = `${o.method === "breed" ? "Ovo" : "Fusão"} · ${o.parents.map((id) => labels.get(id)).join(" + ")} · ${price(o.cost)} · ${changes.length ? `Mutação em ${changes.join(" e ")}` : "Sem mutação"}`;
				row.append(line);
			}
			return row;
		}),
	);
}

function progressCard(title, description, label, enabled, onClick) {
	const card = document.createElement("article");
	card.className = "goal";
	const heading = document.createElement("strong");
	heading.textContent = title;
	const detail = document.createElement("small");
	detail.textContent = description;
	const button = document.createElement("button");
	button.className = "primary";
	button.textContent = label;
	button.disabled = !enabled;
	button.onclick = onClick;
	card.append(heading, detail, button);
	return card;
}
function renderProgression() {
	const view = state.progression;
	element("progression").hidden = !view;
	element("level-progress").hidden = !view;
	if (!view) return;
	element("level-progress").max = view.requiredXp;
	element("level-progress").value = state.xp;
	element("unlocks").textContent = [
		`Faltam ${view.requiredXp - state.xp} XP para o nível ${state.level + 1}`,
		...view.unlocks.map(
			(u) => `${u.active ? "✓" : `Nível ${u.level}`} ${u.title}`,
		),
	].join(" · ");
	const requirements = (r) =>
		`Colônia N${r.level} · Laboratório N${r.lab} · ${price(r.cost)}`;
	const cards = view.projects.map((r) =>
		progressCard(
			r.title,
			r.description + (r.done ? "" : ` · ${requirements(r)}`),
			r.done ? "Concluída" : "Pesquisar",
			r.available && !r.done,
			() => sendAction({ type: "research", project: r.id }),
		),
	);
	const i = state.creatures.findIndex((c) => c.id === workerId);
	const c = state.creatures[i];
	if (c?.role === "trabalhador") {
		const r = view.stages.find((s) => s.target === c.level + 1);
		cards.push(
			progressCard(
				`${speciesData[c.species].name} #${i + 1} · N${c.level}`,
				r ? `Logística · ${requirements(r)}` : "Nível máximo",
				"Evoluir",
				r?.available,
				() => sendAction({ type: "evolve", creature: c.id, target: r.target }),
			),
		);
	}
	const recipe = view.refining;
	cards.push(
		progressCard(
			`Refino · +${recipe.amount} cristal`,
			price(recipe.cost),
			recipe.space ? "Refinar" : "Estoque cheio",
			recipe.space,
			() => sendAction({ type: "refine" }),
		),
	);
	const event = view.fair;
	cards.push(
		progressCard(
			event.title,
			`${price(event.cost)} por 1 cristal e ${event.xp} XP · Renova às 00h UTC`,
			event.claimed ? "Troca feita" : event.space ? "Trocar" : "Estoque cheio",
			!event.claimed && event.space,
			() => sendAction({ type: "trade", day: event.day }),
		),
	);
	element("projects").replaceChildren(...cards);
	element("goals").replaceChildren(
		...view.objectives.map((g) =>
			progressCard(
				g.title,
				`+${g.xp} XP`,
				g.claimed ? "Recebido" : g.completed ? "Receber" : "Em andamento",
				g.completed && !g.claimed,
				() => sendAction({ type: "claim", goal: g.id }),
			),
		),
	);
}

let squadOwner = null;
let squad = new Set();
function renderExpedition() {
	const view = state.expedition;
	element("expedition").hidden = !view;
	if (!view) return;
	if (squadOwner !== state.id) {
		squadOwner = state.id;
		squad = new Set(view.roster.slice(0, 3).map((c) => c.id));
	}
	const roster = element("squad");
	const legend = document.createElement("legend");
	legend.textContent = `Equipe · ${squad.size}/3`;
	roster.replaceChildren(
		legend,
		...view.roster.map((c, i) => {
			const label = document.createElement("label");
			const check = document.createElement("input");
			check.type = "checkbox";
			check.checked = squad.has(c.id);
			check.disabled = !check.checked && squad.size >= 3;
			check.onchange = () => {
				if (check.checked) squad.add(c.id);
				else squad.delete(c.id);
				renderExpedition();
				element("squad")
					.querySelectorAll("input")
					[i].focus({ preventScroll: true });
			};
			const detail = document.createElement("small");
			detail.textContent = `Vida ${c.hp} · Ataque ${c.attack} · Defesa ${c.armor} · ${c.ability}`;
			label.append(
				check,
				` ${speciesData[state.creatures[i].species].name} #${i + 1}`,
				detail,
			);
			return label;
		}),
	);
	element("treasures").textContent =
		`Achados · ${view.treasures.join(" · ") || "Nenhum"}`;
	element("paths").replaceChildren(
		...view.paths.map((r) =>
			progressCard(
				r.title,
				`${r.enemy} · Vida ${r.hp} · Ataque ${r.attack} · Defesa ${r.armor}${r.defense ? ` · Proteção da torre +${r.cover}` : ""} · ${r.cleared ? "Sem nova recompensa" : `${r.loot} e ${r.xp} XP`}`,
				r.locked ||
					(r.cleared ? "Treinar" : r.defense ? "Defender" : "Explorar"),
				!r.locked && squad.size > 0,
				() => sendAction({ type: "battle", encounter: r.id, team: [...squad] }),
			),
		),
	);
	const report = state.combat.last;
	const log = element("battle-log");
	log.hidden = !report;
	if (!report) return;
	const path = view.paths.find((r) => r.id === report.encounter);
	log.querySelector("summary").textContent =
		`${report.won ? "Vitória" : "Derrota"} · ${path?.title ?? report.encounter} · ${report.rounds.length} rodadas · +${report.reward} XP`;
	log.querySelector("ol").replaceChildren(
		...report.rounds.map((r) => {
			const li = document.createElement("li");
			li.textContent = `Dano causado ${r.damage} · recebido ${r.received} · vida do inimigo ${r.remaining}`;
			return li;
		}),
	);
}
