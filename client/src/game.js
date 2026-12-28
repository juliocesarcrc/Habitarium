import { drawLandscape } from "./landscape.js";
import { creatureSkin, appearances } from "./sprites.js";
import { pickCreature, setupCamera, sampleTrail } from "./camera.js";
import {
	badge,
	loadArt,
	paint,
	colonyCues,
	mapEffects,
	workCountdown,
} from "./art.js";
import { connect } from "./network.js";
const effects = mapEffects(iso);
const element = (id) => document.getElementById(id);
const sound = setupSound();
let synced = false;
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
	ninho: "◉",
	incubadora: "◇",
};
const speciesEmoji = {
	lumifox: "🦊",
	mossling: "🌿",
	aquafin: "🐟",
	embercub: "🐾",
	crystowl: "🦉",
	amethyst: "💜",
	starwhisp: "✨",
};
let visitMap = null;
function refreshMaps() {
	if (state) draw();
	const dialog = document.getElementById("visit");
	if (visitMap && dialog.open && dialog.dataset.owner === visitMap.id)
		drawMap(document.getElementById("visit-map").getContext("2d"), visitMap);
}
document.getElementById("visit").addEventListener("close", () => {
	visitMap = null;
});
loadArt(refreshMaps).then(() => {
	for (const btn of document.querySelectorAll("[data-tool]")) {
		const icon = badge("colony", btn.dataset.tool, 28);
		if (icon) {
			btn.firstChild.textContent = btn.firstChild.textContent.slice(1);
			btn.prepend(icon);
		}
	}
	if (state) renderUI();
});
let selectedCreatureId = null;
let walkOrder = null;
let selected = null,
	moving = false;
let state = null,
	speciesData = {},
	world = { players: [] },
	tool = "select";
const {
	chat,
	ranking,
	report,
	social,
	market,
	eggTrade,
	sendAction,
	visit,
	permission,
} = connect((msg) => {
	if (msg.type === "state" || msg.type === "update") {
		const previous = synced ? state : null;
		synced = true;
		if (!previous || previous.id !== msg.player.id) effects.clear();
		if (!document.hidden) {
			const cues = colonyCues(previous, msg.player);
			if (!reducedMotion.matches) effects.push(cues, performance.now());
			if (cues.length) sound.signal(cues[0].kind);
		}
		trackMovement(previous, msg.player);
		trackWork(previous, msg.player);
		state = { nests: [], eggs: [], sources: [], ...msg.player };
		if (guidedTool && state.buildings.some((b) => b.type === guidedTool))
			document.querySelector('[data-tool="select"]').click();
		if (msg.world) world = msg.world;
		if (msg.species) speciesData = msg.species;
		// O mapa não depende da disponibilidade dos painéis de tarefas ou genética.
		if (!state.creatures.some((c) => c.id === selectedCreatureId)) {
			selectedCreatureId =
				state.creatures.find((c) => c.role === "trabalhador")?.id ??
				state.creatures.find((c) => c.role === "reprodutor")?.id;
		}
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
		visitMap = msg.map;
		dialog.dataset.owner = msg.map.id;
		document.getElementById("visit-title").textContent =
			`${msg.map.name} - somente leitura`;
		drawMap(document.getElementById("visit-map").getContext("2d"), msg.map);
		dialog.showModal();
	}
	if (msg.type === "ranking") {
		element("leaders").replaceChildren(
			...msg.items.map((p) => {
				const li = document.createElement("li");
				li.textContent = `${p.name} · Nível ${p.level} · ${p.xp} XP`;
				return li;
			}),
		);
	}
	if (msg.type === "chat") {
		const box = element("chat-lines"),
			row = document.createElement("div"),
			body = document.createElement("span");
		row.className = "player";
		row.dataset.author = msg.line.author;
		body.textContent = `${msg.line.name} · ${msg.line.text}`;
		row.append(body);
		if (msg.line.author !== state.id)
			moderation(row, msg.line.author, msg.line.name, msg.line);
		else if (element("chat-text").value.trim() === msg.line.text)
			element("chat-text").value = "";
		box.append(row);
		if (box.childElementCount > 30) box.firstElementChild.remove();
		box.scrollTop = box.scrollHeight;
	}
	if (msg.type === "reported" || msg.type === "error" || msg.type === "notice")
		element("community-status").textContent = msg.message;
	if (msg.type === "market") {
		marketData = msg;
		renderTrades();
	}
	if (msg.type === "offline") {
		synced = false;
		workClocks.clear();
		clearInterval(workTimer);
		buildingMenu.close();
		creatureMenu.close();
		walkOrder = null;
		sound.pause();
		effects.clear();
		travel.clear();
		dragPreview = null;
		draw();
		document.getElementById("visit").close();
		marketData = null;
		element("chat-lines").replaceChildren();
		element("report-dialog").close();
	}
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
	const tile =
		map.terrain[y][x] === "grass" && (x + 3 * y) % 11 === 0
			? "flowers"
			: "grass";
	if (paint(ctx, "terrain", tile, p.x - 32.5, p.y - 0.5, 65, 33)) {
		if (map === state && selected?.x === x && selected.y === y) {
			polygon(
				ctx,
				[
					p,
					{ x: p.x + 32, y: p.y + 16 },
					{ x: p.x, y: p.y + 32 },
					{ x: p.x - 32, y: p.y + 16 },
				],
				"#ffc60077",
				"#fff1ad",
			);
		}
		return;
	}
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
	const size = b.type === "centro" ? 66 : 54;
	if (paint(ctx, "colony", b.type, p.x - size / 2, p.y + 27 - size, size)) {
		if (b.level > 1) {
			ctx.save();
			ctx.fillStyle = "#442323";
			ctx.beginPath();
			ctx.arc(p.x + 17, p.y + 18, 8, 0, 2 * Math.PI);
			ctx.fill();
			ctx.fillStyle = "#ffe397";
			ctx.font = "bold 11px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(String(b.level), p.x + 17, p.y + 22);
			ctx.restore();
		}
		return;
	}
	const color =
		{
			centro: "#d7a85d",
			casa: "#d88c75",
			deposito: "#9bafaa",
			laboratorio: "#9a83c9",
			torre: "#8295a6",
			ninho: "#bc7843",
			incubadora: "#428898",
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
	ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
	ctx.imageSmoothingQuality = "high";
	for (let s = 0; s < COLS + ROWS - 1; s++)
		for (let x = 0; x < COLS; x++) {
			const y = s - x;
			if (y >= 0 && y < ROWS) drawTile(ctx, map, x, y);
		}
	drawLandscape(ctx, map.terrain, iso);
	for (const source of map.sources ?? []) {
		const p = iso(source.x, source.y);
		ctx.save();
		if (source.resource === "cristal" && map.mine?.stock === 0)
			ctx.globalAlpha = 0.5;
		const painted = paint(
			ctx,
			"colony",
			source.resource,
			p.x - 21,
			p.y - 17,
			42,
		);
		ctx.restore();
		if (painted) continue;
		if (source.resource === "cristal") {
			ctx.fillStyle = map.mine?.stock ? "#7439bd" : "#675f70";
			ctx.beginPath();
			ctx.moveTo(p.x, p.y + 1);
			ctx.lineTo(p.x + 17, p.y + 15);
			ctx.lineTo(p.x, p.y + 29);
			ctx.lineTo(p.x - 17, p.y + 15);
			ctx.closePath();
			ctx.fill();
			ctx.fillStyle = "#fff";
			ctx.font = "bold 14px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText("C", p.x, p.y + 20);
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
	if (map === state && selected) {
		const p = iso(selected.x, selected.y);
		ctx.save();
		ctx.lineWidth = 2;
		polygon(
			ctx,
			[
				p,
				{ x: p.x + 32, y: p.y + 16 },
				{ x: p.x, y: p.y + 32 },
				{ x: p.x - 32, y: p.y + 16 },
			],
			"transparent",
			"#995414",
		);
		ctx.restore();
	}
}
const creatureTargets = [];
const travel = new Map();
const workClocks = new Map();
let workTimer;
function trackWork(previous, next) {
	if (previous?.creatures === next.creatures) return;
	const now = performance.now();
	const before = new Map(workClocks);
	workClocks.clear();
	for (const c of next.creatures) {
		if (!c.workLeftMs) continue;
		const resource = c.cargo?.resource ?? c.pickup?.resource ?? c.task;
		const old = before.get(c.id);
		const ongoing =
			old &&
			old.resource === resource &&
			old.activity === c.activity &&
			old.left >= c.workLeftMs;
		const until = now + c.workLeftMs;
		workClocks.set(c.id, {
			resource,
			activity: c.activity,
			left: c.workLeftMs,
			until: ongoing ? Math.min(old.until, until) : until,
			total: ongoing ? old.total : c.workLeftMs,
		});
	}
	clearInterval(workTimer);
	if (workClocks.size)
		workTimer = setInterval(() => {
			if (document.hidden) return;
			const time = performance.now();
			for (const label of element("creatures").querySelectorAll(
				"[data-work]",
			)) {
				const text = workText(label.dataset.work, time);
				if (label.textContent !== text) label.textContent = text;
			}
			if (!animation) drawCreatures();
			if ([...workClocks.values()].every((clock) => clock.until <= time))
				clearInterval(workTimer);
		}, 100);
}
function workText(id, now) {
	const clock = workClocks.get(id);
	if (!clock) return "";
	return ` · ${workCountdown(clock.until - now) || "Finalizando"}`;
}
function drawWork(ctx, clock, p, now) {
	const left = Math.max(0, clock.until - now);
	const roundedLeft = Math.ceil(left / 100) * 100;
	const fraction =
		1 - (reducedMotion.matches ? roundedLeft : left) / clock.total;
	const scale = Math.max(1, Math.min(1.65, 760 / canvas.clientWidth));
	ctx.save();
	ctx.translate(p.x, p.y - 16);
	ctx.scale(scale, scale);
	ctx.beginPath();
	ctx.roundRect(-28, -25, 56, 25, 8);
	ctx.fillStyle = "#183843f5";
	ctx.fill();
	ctx.strokeStyle = "#fff9dc";
	ctx.lineWidth = 1;
	ctx.stroke();
	paint(ctx, "icons", clock.resource, -24, -24, 17);
	ctx.textAlign = "center";
	ctx.fillStyle = "white";
	ctx.font = "bold 11px system-ui";
	ctx.fillText(workCountdown(left) || "…", 9, -11);
	ctx.fillStyle = "#536e78";
	ctx.fillRect(-22, -7, 44, 4);
	ctx.fillStyle = clock.activity === "unloading" ? "#ffd472" : "#7df1b0";
	ctx.fillRect(-22, -7, 44 * Math.max(0, fraction), 4);
	ctx.restore();
}
let dragPreview = null;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function stopMotion() {
	travel.clear();
	effects.clear();
	if (state) drawCreatures();
}
reducedMotion.addEventListener("change", stopMotion);
document.addEventListener("visibilitychange", () => {
	if (document.hidden) stopMotion();
});
function trackMovement(previous, next) {
	if (
		!previous ||
		previous.id !== next.id ||
		reducedMotion.matches ||
		document.hidden
	) {
		travel.clear();
		return;
	}
	const prior = new Map(previous.creatures.map((c) => [c.id, c.position]));
	const start = performance.now();
	const present = new Set(next.creatures.map((c) => c.id));
	for (const id of travel.keys()) if (!present.has(id)) travel.delete(id);
	for (const c of next.creatures) {
		const before = prior.get(c.id);
		if (!before || !c.position || c.activity === "nesting") {
			travel.delete(c.id);
			continue;
		}
		if (sameTile(before, c.position)) continue;
		const path = c.trail;
		if (
			path?.length > 1 &&
			sameTile(path[0], before) &&
			sameTile(path.at(-1), c.position)
		) {
			travel.set(c.id, { path, start });
		} else travel.delete(c.id);
	}
}
const background = document.createElement("canvas");
let animation = 0;
function draw() {
	if (!state) return;
	if (
		background.width !== canvas.width ||
		background.height !== canvas.height
	) {
		background.width = canvas.width;
		background.height = canvas.height;
	}
	const layer = background.getContext("2d");
	layer.setTransform(ctx.getTransform());
	drawMap(layer, state);
	drawCreatures();
}
function drawCreatures() {
	if (!state) return;
	const now = performance.now();
	creatureTargets.length = 0;
	ctx.clearRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(background, 0, 0, 960, 650);
	const groups = new Map();
	for (const c of state.creatures) {
		if (!c.position) continue;
		const motion = travel.get(c.id);
		if (motion) {
			const pose = sampleTrail(motion.path, now - motion.start, 960);
			if (pose) {
				groups.set(c.id, [{ ...c, position: pose, pose }]);
				continue;
			}
			travel.delete(c.id);
		}
		const key = c.position.y * COLS + c.position.x;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(c);
	}
	const indicators = [];
	for (const group of groups.values()) {
		const c = group.find((c) => c.id === selectedCreatureId) ?? group[0];
		const p = iso(c.position.x, c.position.y);
		creatureTargets.push({
			x: p.x,
			y: p.y + 7,
			ids: group.map((member) => member.id),
		});
		if (c.id === selectedCreatureId) {
			ctx.beginPath();
			ctx.arc(p.x, p.y + 7, 18, 0, 2 * Math.PI);
			ctx.strokeStyle = "#205438";
			ctx.lineWidth = 2;
			ctx.stroke();
			ctx.lineWidth = 1;
		}
		let animated = false;
		if (c.pose && Object.hasOwn(appearances, c.species)) {
			ctx.save();
			ctx.translate(p.x, p.y + 7);
			if (c.pose.right) ctx.scale(-1, 1);
			// Os quadros originais têm margens maiores que os dos guerreiros.
			const size = appearances[c.species].role === "guerreiro" ? 32 : 40;
			animated = paint(
				ctx,
				"walking",
				`${creatureSkin(c.species)}-${c.pose.frame}`,
				-size / 2,
				-size / 2,
				size,
			);
			ctx.restore();
		}
		if (
			!animated &&
			!paint(ctx, "creatures", c.species, p.x - 16, p.y - 9, 32)
		) {
			const meta = speciesData[c.species] || { color: "#83b99a" };
			ctx.fillStyle = meta.color;
			ctx.beginPath();
			ctx.arc(p.x, p.y + 7, 10, 0, Math.PI * 2);
			ctx.fill();
			ctx.font = "16px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(speciesEmoji[c.species] || "✦", p.x, p.y + 2);
		}
		const clock = workClocks.get(c.id);
		if (clock) indicators.push({ clock, p });
		else if (c.cargo)
			paint(ctx, "icons", c.cargo.resource, p.x - 19, p.y - 19, 16);
		if (group.length > 1) {
			ctx.save();
			ctx.fillStyle = "#213d36";
			ctx.beginPath();
			ctx.arc(p.x + 14, p.y - 4, 9, 0, Math.PI * 2);
			ctx.fill();
			ctx.fillStyle = "white";
			ctx.textAlign = "center";
			ctx.font = "bold 11px sans-serif";
			ctx.fillText(String(group.length), p.x + 14, p.y);
			ctx.restore();
		}
	}
	for (const { clock, p } of indicators) drawWork(ctx, clock, p, now);
	const showingEffects = effects.draw(ctx, now);
	if (dragPreview) {
		const { id, point } = dragPreview;
		const c = state.creatures.find((c) => c.id === id);
		const t = tileAt(point.x, point.y),
			p = iso(t.x, t.y);
		if (c?.role === "trabalhador")
			for (const bank of state.banks ?? []) {
				const pos = iso(bank.x, bank.y);
				ctx.save();
				ctx.fillStyle = bank.resource === "agua" ? "#05759e" : "#69534d";
				ctx.strokeStyle = "#fff4d7";
				ctx.lineWidth = 1.5;
				ctx.beginPath();
				ctx.ellipse(pos.x, pos.y + 16, 9, 8, 0, 0, Math.PI * 2);
				ctx.fill();
				ctx.stroke();
				paint(ctx, "icons", bank.resource, pos.x - 7, pos.y + 9, 14);
				ctx.restore();
			}
		const color = canDrop(c, t) ? "#146745" : "#ad3029";
		ctx.save();
		ctx.lineWidth = 2;
		polygon(
			ctx,
			[
				p,
				{ x: p.x + 32, y: p.y + 16 },
				{ x: p.x, y: p.y + 32 },
				{ x: p.x - 32, y: p.y + 16 },
			],
			`${color}66`,
			color,
		);
		ctx.globalAlpha = 0.83;
		if (c) paint(ctx, "creatures", c.species, point.x - 19, point.y - 41, 38);
		ctx.restore();
	}
	if ((travel.size || showingEffects) && !animation)
		animation = requestAnimationFrame(() => {
			animation = 0;
			drawCreatures();
		});
}
const resourceLabels = {
	madeira: ["🪵", "Madeira"],
	pedra: ["🪨", "Pedra"],
	agua: ["💧", "Água"],
	polen: ["🌼", "Pólen"],
	cristal: ["💎", "Cristal"],
};
// Keep interactive rows mounted across server updates. Never transfer focus by
// list index: a different creature, listing or player can occupy the same slot.
function updateRows(panel, ...rows) {
	const active = document.activeElement;
	const focused = panel.contains(active) ? active.closest("[data-row]") : null;
	const previous = new Map(
		Array.from(panel.children, (row) => [row.dataset.row, row]),
	);
	const next = rows.filter(Boolean).map((row) => {
		if (typeof row === "string") return document.createTextNode(row);
		const old = previous.get(row.dataset.row);
		if (old === row || !old?.isEqualNode(row)) return row;
		// Equal markup can still carry newer command arguments or checkbox state.
		const buttons = old.querySelectorAll("button");
		row.querySelectorAll("button").forEach((b, i) => {
			buttons[i].onclick = b.onclick;
		});
		const check = row.querySelector("input");
		if (check) old.querySelector("input").checked = check.checked;
		return old;
	});
	const retained = new Set(next);
	for (const child of Array.from(panel.childNodes))
		if (!retained.has(child)) child.remove();
	next.forEach((row, i) => {
		const before = panel.childNodes[i] ?? null;
		if (row !== before) panel.insertBefore(row, before);
	});
	if (!focused || (document.activeElement === active && !active.disabled))
		return;
	const replacement = next.find(
		(row) => row.dataset?.row === focused.dataset.row,
	);
	const control =
		active === focused
			? replacement
			: Array.from(replacement?.querySelectorAll("input,button") ?? []).find(
					(b) =>
						b.tagName === active.tagName &&
						b.textContent === active.textContent,
				);
	if (control && !control.disabled) control.focus({ preventScroll: true });
	else {
		// Leave Tab near the completed action, away from unrelated actions.
		panel.tabIndex = -1;
		panel.focus({ preventScroll: true });
	}
}
function renderUI() {
	if (!state) return;
	renderExpedition();
	renderProgression();
	document.getElementById("level").textContent =
		`NÍVEL ${state.level} · ${state.xp} XP`;

	document.getElementById("resources").innerHTML = Object.entries(
		resourceLabels,
	)
		.map(
			([k, v]) =>
				`<div class="resource"><span>${v[0]}</span>${v[1]}: ${state.resources[k] || 0}/${state.capacity}</div>`,
		)
		.join("");
	document.getElementById("creature-count").textContent =
		`${populationUsed()}/${state.housing ?? "?"}`;
	document.querySelectorAll("#resources .resource span").forEach((span, i) => {
		const icon = badge("icons", Object.keys(resourceLabels)[i]);
		if (icon) span.replaceWith(icon);
	});
	const hasWorkers = state.creatures.every((c) => c.position);
	const hasGenetics =
		!!state.genetics &&
		Array.isArray(state.discoveries) &&
		state.creatures.every((c) => c.genes);
	element("compatibility").hidden =
		hasWorkers &&
		hasGenetics &&
		!!state.progression &&
		!!state.expedition &&
		!!state.exchange;
	element("worker-panel").hidden = !hasWorkers;
	element("breeding-panel").hidden = !hasGenetics;
	element("discovery-count").parentElement.hidden = !hasGenetics;
	if (hasWorkers) renderCreatures();
	renderPlayers();
	if (!hasGenetics) return;
	const parents = state.creatures.map((c, i) => [
		c.id,
		`${speciesData[c.species]?.name || c.species} #${i + 1} (${c.role})`,
	]);
	tradeChoices(element("parent-a"), parents, "Sem criaturas");
	tradeChoices(element("parent-b"), parents, "Sem criaturas", 1);
	showChances();
	renderBestiary();
}
function renderPlayers() {
	renderTrades();
	renderSocial();
	const dialog = document.getElementById("visit");
	if (
		dialog.open &&
		!world.players.some((p) => p.id === dialog.dataset.owner && p.canVisit)
	)
		dialog.close();
	updateRows(
		element("players"),
		...world.players.map((p) => {
			const row = document.createElement("div"),
				label = document.createElement("span"),
				status = document.createElement("em");
			row.className = "player";
			row.dataset.row = p.id;
			label.textContent = p.name + (p.id === state?.id ? " (voc\u00ea)" : "");
			status.textContent = `online - Nv. ${p.level}`;
			row.append(label, status);
			if (state && p.id !== state.id && typeof p.allowed === "boolean") {
				visitControls(row, p);
				moderation(row, p.id, p.name);
				if (state.social && !state.social.links.some((l) => l.peer === p.id))
					row.append(
						socialButton("Adicionar amigo", () =>
							social({ kind: "invite", target: p.id }),
						),
					);
			}
			return row;
		}),
	);
}
function selectCreature(id) {
	const creature = state.creatures.find((c) => c.id === id);
	if (!creature) return;
	walkOrder = null;
	selectedCreatureId = id;
	if (!moving && tool === "select") {
		selected = state.buildings.some((b) => sameTile(b, creature.position))
			? { ...creature.position }
			: null;
		renderSelection();
	}
	renderProgression();
	renderCreatures();
	draw();
}
function canDrop(c, t) {
	return (
		c &&
		c.activity !== "nesting" &&
		state.terrain[t.y]?.[t.x] === "grass" &&
		!state.buildings.some((b) => sameTile(b, t)) &&
		(c.role === "trabalhador" || !state.sources.some((s) => sameTile(s, t)))
	);
}
const creatureDrag = {
	pick(point) {
		if (!state || moving || walkOrder || tool !== "select") return;
		return pickCreature(creatureTargets, point, selectedCreatureId, false);
	},
	preview(id, point) {
		dragPreview = point ? { id, point } : null;
		drawCreatures();
	},
	drop(id, point) {
		if (!state || moving || tool !== "select") return;
		const c = state.creatures.find((c) => c.id === id);
		const target = tileAt(point.x, point.y);
		if (!canDrop(c, target)) {
			notice(
				c?.activity === "nesting"
					? "Aguarde a conclusão do ninho."
					: "Escolha grama livre. Apenas trabalhadores coletam em fontes.",
			);
			return;
		}
		selectCreature(id);
		sendAction({ type: "walk", creature: id, ...target });
	},
};
setupCamera(
	canvas,
	draw,
	({ x: px, y: py }) => {
		if (!state) return;
		if (walkOrder) return orderWalk(tileAt(px, py));
		if (!moving && tool === "select") {
			const id = pickCreature(
				creatureTargets,
				{ x: px, y: py },
				selectedCreatureId,
			);
			if (id) return selectCreature(id);
		}
		let t = tileAt(px, py);
		if (
			!moving &&
			tool === "select" &&
			!state.buildings.some((b) => sameTile(b, t))
		) {
			const hit = state.buildings.find((b) => {
				if (!["ninho", "incubadora"].includes(b.type)) return false;
				const pos = iso(b.x, b.y);
				return (
					Math.abs(px - pos.x) <= 21 && py >= pos.y - 19 && py <= pos.y + 15
				);
			});
			if (hit) t = { x: hit.x, y: hit.y };
		}
		if (t.x < 0 || t.y < 0 || t.x >= COLS || t.y >= ROWS) return;
		if (moving && selected) {
			sendAction({ type: "move", ...selected, toX: t.x, toY: t.y });
			moving = false;
		} else if (tool !== "select") {
			buildAt(t);
		}
		selected = t;
		renderSelection();
		draw();
	},
	creatureDrag,
	openMapMenu,
);
document.querySelectorAll("[data-tool]").forEach((btn) => {
	btn.setAttribute("aria-pressed", String(btn.dataset.tool === tool));
	btn.addEventListener("click", () => {
		guidedTool = null;
		if (walkOrder) {
			walkOrder = null;
			renderCreatures();
		}
		tool = btn.dataset.tool;
		moving = false;
		selected = null;
		if (state) {
			renderSelection();
			draw();
		}
		document.querySelectorAll("[data-tool]").forEach((b) => {
			b.classList.toggle("active", b === btn);
			b.setAttribute("aria-pressed", String(b === btn));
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
	renderFacility(building);
	if (buildingMenu.open) refreshBuildingMenu(building);
	element("building-actions").hidden =
		!building || building.type === "centro" || moving;
	if (!selected) {
		element("tile").textContent =
			"Árvore · Pedras · Nascente · Flores de pólen" +
			(state.mine ? " · Mina de cristais" : "");
		return;
	}
	const { x, y } = selected;
	const source = state.sources.find((s) => s.x === x && s.y === y);
	const bank = state.banks?.find((s) => sameTile(s, selected));
	const label = bank
		? bank.resource === "agua"
			? "Margem do lago · Coleta de água"
			: "Sopé da montanha · Coleta de pedra"
		: building
			? `${building.type} · nível ${building.level}`
			: source
				? source.resource === "cristal"
					? `Mina de cristais · ${state.mine.stock}/${state.mining.capacity}`
					: `Coleta de ${source.resource}`
				: state.creatures.some((c) => sameTile(c.position, selected))
					? "Célula com criatura"
					: {
							grass: "Grama",
							water: "Lago · Colete água na margem",
							rock: "Montanha · Colete pedra ao redor",
							flowers: "Flores",
						}[state.terrain[y][x]];
	const tileText = `(${x}, ${y}) ${label}`;
	if (element("tile").textContent !== tileText)
		element("tile").textContent = tileText;
	if (building) {
		const busy = !!facilityJob(building);
		element("move").disabled = busy;
		element("remove").disabled = busy || !!building.removalReason;
		element("remove").title = building.removalReason ?? "";
		element("upgrade").disabled = busy || !building.upgrade;
		element("upgrade").hidden = building.type === "incubadora";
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
		btn.setAttribute("aria-pressed", String(btn.dataset.tool === "select"));
	});
	notice("Toque na grama livre para mover. Selecionar cancela.");
	renderSelection();
};
element("upgrade").onclick = () => sendAction({ type: "upgrade", ...selected });
element("remove").onclick = () => {
	const b = state.buildings.find((b) => sameTile(b, selected));
	if (b) openBuildingMenu(b, buildingScreen(b), true);
};

const buildingMenu = element("building-menu");
const buildingNames = {
	centro: "Centro da colônia",
	casa: "Casa",
	deposito: "Depósito",
	laboratorio: "Laboratório",
	ninho: "Ninho",
	incubadora: "Incubadora",
	torre: "Torre",
};
let menuTarget;
function buildingScreen(b) {
	const p = iso(b.x, b.y),
		rect = canvas.getBoundingClientRect();
	return {
		x: rect.left + (p.x * rect.width) / 960,
		y: rect.top + ((p.y + 12) * rect.height) / 650,
	};
}
function openMapMenu(point, screen, held) {
	if (!state || !synced || buildingMenu.open || creatureMenu.open) return false;
	const id =
		held ?? pickCreature(creatureTargets, point, selectedCreatureId, false);
	if (id) return openCreatureMenu(id, screen);
	walkOrder = null;
	const tile = tileAt(point.x, point.y);
	const b =
		state.buildings.find((b) => sameTile(b, tile)) ??
		state.buildings
			.filter((b) => {
				const p = iso(b.x, b.y),
					size = b.type === "centro" ? 66 : 54;
				return (
					Math.abs(point.x - p.x) <= size * 0.39 &&
					point.y >= p.y + 30 - size &&
					point.y <= p.y + 22
				);
			})
			.sort((a, b) => b.x + b.y - a.x - a.y)[0];
	if (!b) return false;
	openBuildingMenu(b, screen);
	return true;
}
function positionBuildingMenu() {
	if (buildingMenu.open) positionMenu(buildingMenu, menuTarget.screen);
}
function positionMenu(dialog, { x, y }) {
	if (!dialog.open) return;

	const left =
		x + dialog.offsetWidth + 16 <= innerWidth
			? x + 8
			: x - dialog.offsetWidth - 8;
	dialog.style.left = `${Math.max(8, Math.min(left, innerWidth - dialog.offsetWidth - 8))}px`;
	dialog.style.top = `${Math.max(8, Math.min(y - 22, innerHeight - dialog.offsetHeight - 8))}px`;
}
function focusPanel(panel) {
	if (!panel) return;
	panel.tabIndex = -1;
	panel.scrollIntoView({ block: "center" });
	panel.focus({ preventScroll: true });
}
function openBuildingMenu(b, screen, confirming = false) {
	if (!synced || buildingMenu.open) return;
	if (tool !== "select" || moving)
		document.querySelector('[data-tool="select"]').click();
	selected = { x: b.x, y: b.y };
	renderSelection();
	draw();
	menuTarget = {
		...selected,
		type: b.type,
		level: b.level,
		owner: state.id,
		screen,
	};
	const icon = badge("colony", b.type, 44);
	element("building-icon").replaceChildren(...(icon ? [icon] : []));
	element("building-name").textContent = buildingNames[b.type];
	element("building-level").textContent = `Nível ${b.level} · (${b.x}, ${b.y})`;
	element("building-info").open = false;
	const links = element("building-links");
	links.replaceChildren();
	function link(title, action) {
		const button = document.createElement("button");
		button.textContent = title;
		button.onclick = () => {
			buildingMenu.close();
			action();
		};
		links.append(button);
	}
	switch (b.type) {
		case "centro":
			link("Progresso da colônia", () => focusPanel(element("progression")));
			break;
		case "casa":
			link("Ver criaturas", () => focusPanel(element("worker-panel")));
			break;
		case "deposito":
			link("Organizar transporte", () => focusPanel(element("worker-panel")));
			break;
		case "laboratorio":
			link("Pesquisar", () => focusPanel(element("projects")));
			link("Evoluir criatura", () =>
				focusPanel(element("evolution-card") ?? element("worker-panel")),
			);
			break;
		case "ninho":
			link("Escolher pais e reproduzir", () =>
				element("choose-parents").click(),
			);
			break;
		case "incubadora":
			link("Incubar ovo", () => focusPanel(element("stored-egg")));
			break;
		case "torre":
			link("Preparar defesa", () => focusPanel(element("squad")));
			break;
	}
	element("building-options").hidden = confirming;
	element("building-confirm").hidden = !confirming;
	buildingMenu.showModal();
	refreshBuildingMenu(b);
	buildingMenu.scrollTop = 0;
	if (confirming) element("building-cancel").focus();
}
function refreshBuildingMenu(b) {
	if (
		!b ||
		state.id !== menuTarget.owner ||
		!sameTile(menuTarget, b) ||
		menuTarget.type !== b.type ||
		menuTarget.level !== b.level
	) {
		buildingMenu.close();
		return;
	}
	const busy = !!facilityJob(b),
		fixed = b.type === "centro";
	const stock = element("building-stock");
	stock.hidden = b.type !== "deposito";
	if (!stock.hidden) stock.replaceChildren(depotStock(b));
	const info = {
		centro:
			"O centro recebe as entregas dos trabalhadores e permanece neste local.",
		casa: `Vagas usadas na colônia · ${populationUsed()}/${state.housing}. Inclui ovos e ninhos em uso.`,
		deposito: `Limite de ${b.localCapacity} por recurso. Disponível somente após a entrega no centro.`,
		laboratorio:
			"Permite pesquisar tecnologias e evoluir a criatura selecionada.",
		torre:
			"Protege a colônia contra o enxame. A defesa usa a torre de maior nível.",
		ninho: element("facility-status").textContent,
		incubadora: element("facility-status").textContent,
	};
	element("building-info").querySelector("p").textContent = info[b.type];
	const special = element("building-links").firstElementChild;
	if (b.type === "ninho" || b.type === "incubadora") {
		special.disabled =
			busy || (b.type === "incubadora" && element("incubate").disabled);
		if (special.disabled) special.textContent = info[b.type];
		else
			special.textContent =
				b.type === "ninho" ? "Escolher pais e reproduzir" : "Incubar ovo";
	}
	const upgrade = element("building-upgrade");
	upgrade.hidden = fixed || b.type === "incubadora";
	const short = Object.entries(b.upgrade ?? {})
		.filter(([k, v]) => v > state.resources[k])
		.map(([k, v]) => `${v - state.resources[k]} ${k}`);
	upgrade.disabled = busy || !b.upgrade || short.length > 0;
	upgrade.querySelector("small").textContent = b.upgrade
		? price(b.upgrade) + (short.length ? ` · Faltam ${short.join(", ")}` : "")
		: "Nível máximo";
	const move = element("building-move"),
		remove = element("building-remove");
	move.hidden = remove.hidden = fixed;
	move.disabled = busy;
	remove.disabled = element("building-accept").disabled =
		busy || fixed || !!b.removalReason;
	remove.querySelector("small").textContent = b.removalReason ?? "";
	if (remove.disabled && !element("building-confirm").hidden)
		setDemolition(false);
	positionBuildingMenu();
}
function setDemolition(value) {
	element("building-options").hidden = value;
	element("building-confirm").hidden = !value;
	element(value ? "building-cancel" : "building-remove").focus();
	positionBuildingMenu();
}
element("building-remove").onclick = () => setDemolition(true);
element("building-cancel").onclick = () => setDemolition(false);
element("building-accept").onclick = () => {
	buildingMenu.close();
	sendAction({ type: "remove", ...selected });
};
for (const id of ["move", "upgrade"])
	element(`building-${id}`).onclick = () => {
		buildingMenu.close();
		element(id).click();
	};
element("building-close").onclick = () => buildingMenu.close();
element("building-info").ontoggle = positionBuildingMenu;
window.addEventListener("resize", positionBuildingMenu);
const creatureMenu = element("creature-menu");
for (const dialog of [buildingMenu, creatureMenu])
	dialog.addEventListener("click", (e) => {
		const r = dialog.getBoundingClientRect();
		if (
			e.target === dialog &&
			(e.clientX < r.left ||
				e.clientX > r.right ||
				e.clientY < r.top ||
				e.clientY > r.bottom)
		)
			dialog.close();
	});

let creatureTarget;
function orderWalk(tile) {
	const id = walkOrder;
	const c = state.creatures.find((c) => c.id === id);
	if (!canDrop(c, tile))
		return notice("Escolha grama livre ou pressione Esc para cancelar.");
	walkOrder = null;
	sendAction({ type: "walk", creature: id, x: tile.x, y: tile.y });
	renderCreatures();
}
function placeCreatureMenu() {
	if (creatureMenu.open) positionMenu(creatureMenu, creatureTarget.screen);
}
function openCreatureMenu(id, screen) {
	if (!synced || buildingMenu.open) return false;
	const c = state.creatures.find((c) => c.id === id);
	if (!c) return false;
	if (tool !== "select" || moving)
		document.querySelector('[data-tool="select"]').click();
	creatureTarget = { id, screen, owner: state.id };
	selectCreature(id);
	const icon = badge("creatures", c.species, 44);
	element("creature-icon").replaceChildren(...(icon ? [icon] : []));
	element("creature-info").open = false;
	const task = element("creature-task");
	task.replaceChildren(
		...Array.from(element("task").options, (o) => o.cloneNode(true)),
	);
	task.value = c.transport ? "transporte" : (c.task ?? "");
	if (!creatureMenu.open) creatureMenu.showModal();
	refreshCreatureMenu();
	creatureMenu.scrollTop = 0;
	return true;
}
function refreshCreatureMenu() {
	const { id, owner, screen } = creatureTarget;
	const index = state.creatures.findIndex((c) => c.id === id);
	const c = state.creatures[index];
	if (!c || state.id !== owner || !synced) return creatureMenu.close();
	const busy = c.activity === "nesting";
	const worker = canHaul(c);
	const resource = (k) =>
		Array.from(element("task").options).find((option) => option.value === k)
			?.textContent ?? k;
	element("creature-name").textContent =
		`${speciesData[c.species].name} #${index + 1}`;
	element("creature-role").textContent =
		`${c.role} · ${speciesData[c.species].rarity} · Nível ${c.level}`;
	element("creature-status").textContent = [
		activities[c.activity],
		`Energia ${c.energy}`,
		c.taskReduction > 0 && `Tempo de tarefas −${c.taskReduction}%`,
		c.transport && "Transporte ao centro",
		c.task && resource(c.task),
		c.cargo && `Carga de ${c.cargo.amount} · ${resource(c.cargo.resource)}`,
		busy && "Aguarde a conclusão do ninho.",
	]
		.filter(Boolean)
		.join(" · ");
	const stats = state.expedition?.roster[index];
	const target = c.destination ?? c.gatherAt;
	element("creature-info").querySelector("p").textContent = [
		`Posição (${c.position.x}, ${c.position.y})`,
		target && `Destino (${target.x}, ${target.y})`,
		stats &&
			`Vida ${stats.hp} · Ataque ${stats.attack} · Defesa ${stats.armor} · ${stats.ability}`,
		c.cargo?.fromDepot
			? "A carga aguarda espaço no centro se o estoque encher."
			: c.cargo &&
				"A entrega vem primeiro. Se o estoque encher, o excedente será descartado.",
	]
		.filter(Boolean)
		.join(" · ");
	function action(name, run, disabled = busy) {
		const button = element(`creature-${name}`);
		button.disabled = disabled;
		button.onclick = () => {
			creatureMenu.close();
			run();
		};
		return button;
	}
	const group = state.creatures.filter((other) =>
		sameTile(c.position, other.position),
	);
	const next = element("creature-next");
	next.hidden = group.length < 2;
	next.textContent = `Alternar criatura · ${group.indexOf(c) + 1}/${group.length}`;
	next.onclick = () =>
		openCreatureMenu(group[(group.indexOf(c) + 1) % group.length].id, screen);
	const nest = state.buildings.find(
		(b) => b.type === "ninho" && sameTile(b, c.position),
	);
	action("nest", () => openBuildingMenu(nest, screen), false).hidden = !nest;
	element("creature-jobs").hidden = !worker || busy;
	const task = element("creature-task");
	task.querySelector('[value="cristal"]').disabled =
		!state.mine || c.role === "carregador";
	action(
		"assign",
		() =>
			sendAction({ type: "assign", creature: id, task: task.value || null }),
		busy || !worker,
	);

	action("move", () => {
		walkOrder = id;
		selected = { ...c.position };
		renderSelection();
		draw();
		renderCreatures();
		mapViewport.focus({ preventScroll: true });
		mapViewport.scrollIntoView({ block: "nearest" });
		notice("Escolha o destino na grama. Esc cancela.");
	});
	const view = state.progression;
	const stage = view?.stages.find((s) => s.target === c.level + 1);
	const evolve = action(
		"evolve",
		() => sendAction({ type: "evolve", creature: id, target: stage.target }),
		busy ||
			!stage?.available ||
			Object.entries(stage.cost).some(
				([key, value]) => state.resources[key] < value,
			),
	);
	evolve.hidden = !view?.evolutionRoles?.includes(c.role);
	evolve.querySelector("small").textContent = stage
		? `Logística · Colônia N${stage.level} · Laboratório N${stage.lab} · ${price(stage.cost)}`
		: "Nível máximo";
	action(
		"pair",
		() => {
			const first = element("parent-a"),
				second = element("parent-b");
			first.value = id;
			const options = state.creatures.filter(
				(other) => other.id !== id && other.activity !== "nesting",
			);
			const mate =
				options.find((other) => other.role === state.genetics.rules.breeder) ??
				options[0];
			if (mate) second.value = mate.id;
			showChances();
			focusPanel(second);
		},
		busy ||
			!state.creatures.some(
				(other) => other !== c && other.activity !== "nesting",
			),
	).hidden = !state.genetics;
	const member = squad.has(id);
	const full = !member && squad.size >= 3;
	action("team", () => {
		if (member) squad.delete(id);
		else if (!full) squad.add(id);
		renderExpedition();
		focusPanel(element("squad"));
	}).textContent = member
		? "Retirar da equipe"
		: full
			? "Gerenciar equipe cheia"
			: "Adicionar à equipe";
	placeCreatureMenu();
}
element("creature-close").onclick = () => creatureMenu.close();
element("creature-info").ontoggle = placeCreatureMenu;
window.addEventListener("resize", placeCreatureMenu);

const activities = {
	nesting: "No ninho",
	mining: "Minerando",
	depleted: "Aguardando regeneração",
	idle: "Livre",
	walking: "A caminho",
	carrying: "Transportando",
	gathering: "Coletando",
	loading: "Carregando no depósito",
	waiting: "Aguardando material ou espaço",
	unloading: "Descarregando",
	blocked: "Sem caminho",
	resting: "Descansando",
	full: "Estoque cheio",
};
function canHaul(c) {
	return c?.role === "trabalhador" || c?.role === "carregador";
}
function depotStock(b) {
	const items = document.createElement("ul");
	items.className = "depot-stock";
	items.setAttribute("aria-label", `Estoque do depósito (${b.x}, ${b.y})`);
	for (const [key, [fallback, label]] of Object.entries(resourceLabels)) {
		const amount = b.stock?.[key] ?? 0;
		if (amount < 1) continue;
		const item = document.createElement("li");
		item.title = label;
		item.setAttribute("aria-label", `${label}, ${amount}`);
		item.append(badge("icons", key, 24) ?? fallback, `× ${amount}`);
		items.append(item);
	}
	if (items.childElementCount) return items;
	const empty = document.createElement("small");
	empty.textContent = "Depósito vazio";
	return empty;
}
function renderCreatures() {
	if (creatureMenu.open) refreshCreatureMenu();
	if (
		walkOrder &&
		!state.creatures.some((c) => c.id === walkOrder && c.activity !== "nesting")
	)
		walkOrder = null;
	const active = state.creatures.find((c) => c.id === selectedCreatureId);
	const mine = state.mine,
		config = state.mining;
	element("task").querySelector('[value="cristal"]').disabled = !mine;
	element("mine-info").hidden = !mine;
	if (mine) {
		const regen =
			mine.stock < config.capacity
				? ` · +${config.regenerationAmount} em até ${(config.regenerationCycles - mine.elapsed) * 10}s`
				: "";
		element("mine-info").textContent =
			`Mina de cristais (${mine.x}, ${mine.y}) · ${mine.stock}/${config.capacity} cristais${regen} · Extração de até ${config.load} por viagem${active?.collectionSeconds ? ` em ${(config.extractionCycles * active.collectionSeconds).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s no N${active.level}, fora o trajeto` : ""}.`;
	}
	const list = element("creatures");
	const summary = element("map-creature");
	const stacked =
		active &&
		state.creatures.some(
			(c) => c !== active && sameTile(c.position, active.position),
		);
	const text = active
		? `${speciesData[active.species].name} #${state.creatures.indexOf(active) + 1} · ${active.role} · N${active.level}${active.collectionSeconds ? ` · Coleta ${active.collectionSeconds.toLocaleString("pt-BR")}s/ciclo` : ""}${active.destination ? ` · Destino (${active.destination.x}, ${active.destination.y})` : ""}${stacked ? " · Toque novamente para alternar" : ""}`
		: "";
	const summaryText = walkOrder
		? `${text} · Escolha o destino no mapa ou use as setas e Enter. Esc cancela.`
		: text;
	if (summary.textContent !== summaryText) summary.textContent = summaryText;
	const existing = new Map(
		Array.from(list.children, (row) => [row.dataset.row, row]),
	);
	updateRows(
		list,
		...state.creatures.map((c, i) => {
			const row = existing.get(c.id) ?? document.createElement("button");
			row.dataset.row = c.id;
			row.className = "creature";

			row.setAttribute("aria-pressed", String(c.id === selectedCreatureId));
			const label = document.createElement("span"),
				info = document.createElement("small");
			const portrait = badge("creatures", c.species, 42);

			label.textContent = `${speciesData[c.species].name} #${i + 1} · ${speciesData[c.species].rarity} · N${c.level}`;
			info.textContent = `${c.role} · ${activities[c.activity]} · Energia ${c.energy}${c.cargo ? ` · ${c.cargo.amount} ${c.cargo.resource}` : c.task ? ` · ${c.task}` : ""}`;
			if (workClocks.has(c.id)) {
				const timer = document.createElement("span");
				timer.dataset.work = c.id;
				timer.textContent = workText(c.id, performance.now());
				info.append(timer);
			}
			label.append(info);
			row.replaceChildren(...(portrait ? [portrait, label] : [label]));
			if (existing.has(c.id)) return row;
			const id = c.id;
			row.onclick = () => selectCreature(id);
			row.oncontextmenu = (e) => {
				e.preventDefault();
				const r = row.getBoundingClientRect();
				openCreatureMenu(id, {
					x: e.clientX || r.left,
					y: e.clientY || r.top,
				});
			};
			row.onkeydown = (e) => {
				if (e.key === "ContextMenu" || (e.key === "F10" && e.shiftKey)) {
					e.preventDefault();
					const r = row.getBoundingClientRect();
					openCreatureMenu(id, { x: r.left, y: r.top });
				}
			};
			return row;
		}),
	);
	const canWork = canHaul(active) && active.activity !== "nesting";
	element("task-label").textContent = canWork
		? `Tarefa de ${speciesData[active.species].name} #${state.creatures.indexOf(active) + 1}`
		: active
			? active.activity === "nesting"
				? "Aguarde a conclusão do ninho."
				: active.role === "guerreiro"
					? "Guerreiros não realizam tarefas de coleta."
					: "Reprodutores não realizam tarefas de coleta."
			: "Selecione um trabalhador";
	const task = element("task");
	task.disabled = !canWork;

	const info = element("transport-info");
	info.hidden = !canWork;
	for (const option of task.options)
		if (option.value && option.value !== "transporte")
			option.disabled =
				active?.role === "carregador" || (option.value === "cristal" && !mine);
	const depots = state.buildings.filter((b) => b.type === "deposito");
	element("depot-info").hidden = !depots.length;
	element("depot-info").replaceChildren(
		...(depots.length && !state.creatures.some((c) => c.role === "carregador")
			? ["Para obter um carregador, combine Lumifox e Aquafin no laboratório."]
			: []),
		...depots.map((b) => {
			const row = document.createElement("div");
			row.className = "depot-row";
			row.append(`(${b.x}, ${b.y})`, depotStock(b));
			return row;
		}),
	);
	if (canWork) {
		const rule = state.transportRules[active.role];
		info.textContent = `Depósito → centro · até ${rule.amount} unidades por viagem · ${active.loadingSeconds.toLocaleString("pt-BR")} s para carregar.`;
		task.value = active.transport ? "transporte" : (active.task ?? "");
	} else task.selectedIndex = -1;
}
element("task").onchange = (event) => {
	if (event.target.disabled) return;
	sendAction({
		type: "assign",
		creature: selectedCreatureId,
		task: event.target.value || null,
	});
	renderCreatures();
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
	const free = populationUsed() < state.housing;
	const hasLab =
		!rules.requiredBuilding ||
		state.buildings.some((row) => row.type === rules.requiredBuilding);
	const busy = [a, b].some((c) => c.activity === "nesting");
	const canBreed =
		!busy &&
		distinct &&
		(!rules.breeder || [a.role, b.role].includes(rules.breeder));
	const speciesLabel = (key) =>
		rules.version >= 6
			? `${speciesData[key].name} · ${rules.fixedRoles[key]}`
			: speciesData[key].name;
	const describe = ([key, n]) =>
		`${speciesLabel(key)} (${speciesData[key].rarity}) ${format(n)}`;
	const odds = weights
		? Object.entries(weights).map(describe).join(" · ")
		: "Par sem receita";
	const parentRarities = [a, b].map((c) => speciesData[c.species].rarity);
	const tiers = parentRarities.reduce(
		(sum, r) => sum + rules.eggRanks.indexOf(r),
		0,
	);
	const chances = Object.entries(rules.eggWeights[tiers]).filter(
		([, weight]) => weight > 0,
	);
	const common = [a, b].filter(
		(c) => speciesData[c.species].rarity === "Comum",
	);
	const inherited =
		common.length === 0
			? "uma das espécies comuns com chances iguais"
			: common.length === 1 || a.species === b.species
				? speciesLabel(common[0].species)
				: `${format(rules.firstSpecies)} de ${speciesLabel(a.species)} e ${format(rules.scale - rules.firstSpecies)} de ${speciesLabel(b.species)}`;
	const eggOdds = !canBreed
		? `selecione um ${rules.breeder}`
		: chances
				.map(
					([rarity, weight]) =>
						`${rarity} ${((100 * weight) / rules.eggScale).toLocaleString("pt-BR", { maximumFractionDigits: 4 })}%`,
				)
				.join(" · ") +
			(rules.eggWeights[tiers].Comum
				? `. Se comum, ${inherited}. Nas demais raridades, chances iguais entre as classes`
				: "");
	element("odds").textContent = distinct
		? `Fusão — ${odds}. Ovo — ${eggOdds}. Mutação por gene — ${format(rules.mutation)}.`
		: "Selecione dois indivíduos diferentes.";
	const nests = state.buildings.filter((n) => n.type === "ninho");
	const available = nests.filter((n) => !facilityJob(n));
	tradeChoices(
		element("nest"),
		available.map((n) => [siteId(n), `N${n.level} · (${n.x}, ${n.y})`]),
		nests.length ? "Todos os ninhos ocupados" : "Construa um ninho",
	);
	const nest = available.find((n) => siteId(n) === element("nest").value);
	element("breed").disabled = !canBreed || !free || !nest;
	let hint = busy
		? "Reprodutor ocupado."
		: !nest
			? "Escolha um ninho livre."
			: "Escolha ao menos um reprodutor.";
	if (nest && canBreed) {
		const seconds = [a, b].map(
			(c) => rules.generationSeconds[speciesData[c.species].rarity],
		);
		const discount = rules.nestDiscountPercent[nest.level - 1];
		hint = `Geração em ${Math.ceil(((seconds[0] + seconds[1]) * (100 - discount)) / 200)} s · Redução de ${discount}%. O reprodutor fica no ninho até o fim.`;
	}
	element("generation").textContent = hint;
	const times = chances
		.map(([rarity]) => rarity)
		.map(
			(r) =>
				`${r} ${(rules.incubationMs[r] ?? rules.incubationMs) / 60000} min`,
		);
	element("breed").textContent = `Gerar ovo · ${price(rules.eggCost)}`;
	if (canBreed)
		element("odds").textContent += ` Incubação · ${times.join(" ou ")}.`;
	element("fuse").disabled = busy || !distinct || !free || !hasLab || !weights;
	if (!hasLab)
		element("odds").textContent += ` A fusão exige ${rules.requiredBuilding}.`;
	element("fuse").textContent = `Fundir · ${price(fusionCost)}`;
	element("egg-status").replaceChildren(
		...state.nests.map((n) => {
			const line = document.createElement("article");
			line.textContent = `Ninho (${n.x}, ${n.y}) · Ovo pronto às ${clockTime(n.finishesAt)}`;
			return line;
		}),
		...state.eggs.map((egg, i) => {
			const row = document.createElement("article");
			row.textContent = `Ovo ${i + 1} · ${egg.rarity} · `;
			row.prepend(badge("eggs", egg.rarity) ?? "");
			if (egg.readyAt !== null) {
				row.append(
					`Em incubação até ${new Date(egg.readyAt).toLocaleTimeString("pt-BR")} · Troca bloqueada`,
				);
			} else {
				const offered = state.exchange.listings.some((o) => o.egg === egg.id);
				row.append(
					offered
						? "Anunciado. Retire do mercado para incubar."
						: "Guardado · Selecione uma incubadora no mapa.",
				);
			}
			return row;
		}),
		free ? "" : "Sem vagas. Construa ou melhore uma casa.",
	);
}
for (const id of ["parent-a", "parent-b", "nest"])
	element(id).onchange = showChances;
element("breed").onclick = () => {
	const nest = state.buildings.find(
		(b) => b.type === "ninho" && siteId(b) === element("nest").value,
	);
	if (!nest) return;
	sendAction({
		type: "breed",
		x: nest.x,
		y: nest.y,
		first: element("parent-a").value,
		second: element("parent-b").value,
	});
};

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
			title.textContent = `${labels.get(c.id)} · ${c.role} · ${speciesData[c.species].rarity}`;
			info.textContent = `Afinidade ${c.genes[0]} · Forma ${c.genes[1]}`;
			title.prepend(badge("creatures", c.species, 36) ?? "");
			row.append(title, info);
			if (c.origin) {
				const o = c.origin;
				const line = document.createElement("p");
				const changes = o.mutations.map((i) => state.genetics.rules.loci[i]);
				line.textContent = `${o.method === "breed" ? "Ovo" : "Fusão"} · ${o.parents.map((id) => labels.get(id) ?? "outra colônia").join(" + ")} · ${price(o.cost)} · ${changes.length ? `Mutação em ${changes.join(" e ")}` : "Sem mutação"}`;
				row.append(line);
			}
			return row;
		}),
	);
}

function progressCard(key, title, description, label, enabled, onClick) {
	const card = document.createElement("article");
	card.className = "goal";
	card.dataset.row = key;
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
	renderGuide(view);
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
			r.id,
			r.title,
			r.description + (r.done ? "" : ` · ${requirements(r)}`),
			r.done ? "Concluída" : "Pesquisar",
			r.available && !r.done,
			() => sendAction({ type: "research", project: r.id }),
		),
	);
	const i = state.creatures.findIndex((c) => c.id === selectedCreatureId);
	const c = state.creatures[i];
	if (c && (view.evolutionRoles ?? ["trabalhador"]).includes(c.role)) {
		const r = view.stages.find((s) => s.target === c.level + 1);
		cards.push(
			progressCard(
				c.id,
				`${speciesData[c.species].name} #${i + 1} · N${c.level}`,
				r ? `Logística · ${requirements(r)}` : "Nível máximo",
				"Evoluir",
				r?.available && c.activity !== "nesting",
				() => sendAction({ type: "evolve", creature: c.id, target: r.target }),
			),
		);
	}
	if (cards.length > view.projects.length) cards.at(-1).id = "evolution-card";
	const recipe = view.refining;
	cards.push(
		progressCard(
			"refine",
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
			"fair",
			event.title,
			`${price(event.cost)} por 1 cristal e ${event.xp} XP · Renova às 00h UTC`,
			event.claimed ? "Troca feita" : event.space ? "Trocar" : "Estoque cheio",
			!event.claimed && event.space,
			() => sendAction({ type: "trade", day: event.day }),
		),
	);
	updateRows(element("projects"), ...cards);
	updateRows(
		element("goals"),
		...view.objectives.map((g) =>
			progressCard(
				g.id,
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
	for (const c of state.creatures)
		if (c.activity === "nesting") squad.delete(c.id);
	const roster = element("squad");
	const legend = document.createElement("legend");
	legend.textContent = `Equipe · ${squad.size}/3`;
	legend.dataset.row = "legend";
	updateRows(
		roster,
		legend,
		...view.roster.map((c, i) => {
			const label = document.createElement("label");
			const check = document.createElement("input");
			label.dataset.row = c.id;
			check.type = "checkbox";
			check.checked = squad.has(c.id);
			check.disabled =
				state.creatures[i].activity === "nesting" ||
				(!check.checked && squad.size >= 3);
			check.onchange = () => {
				if (check.checked) squad.add(c.id);
				else squad.delete(c.id);
				renderExpedition();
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
	updateRows(
		element("paths"),
		...view.paths.map((r) =>
			progressCard(
				r.id,
				r.title,
				`${r.enemy} · Vida ${r.hp} · Ataque ${r.attack} · Defesa ${r.armor}${r.defense ? ` · Proteção da torre +${r.cover}` : ""} · ${r.cleared ? "Sem nova recompensa" : `${r.loot} · ${r.xp} XP · ${state.eggMarket?.firstWins[r.id] ?? 0} selos`}`,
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

function tradeChoices(select, items, empty, initial = 0) {
	const choices = items.length ? items : [["", empty]];
	select.disabled = !items.length;
	if (
		select.options.length === choices.length &&
		choices.every(
			([id, name], i) =>
				select.options[i].value === id &&
				select.options[i].textContent === name,
		)
	)
		return;
	const selected = select.value;
	select.replaceChildren(...choices.map(([id, name]) => new Option(name, id)));
	if (items.some(([id]) => id === selected)) select.value = selected;
	else if (items.length)
		select.selectedIndex = Math.min(initial, items.length - 1);
}
let marketData = null;
function renderTrades() {
	const book = state?.exchange;
	const panel = element("egg-trades");
	panel.hidden =
		!state?.eggMarket ||
		!book?.listings ||
		!world.players.some((p) => typeof p.allowed === "boolean");
	if (panel.hidden) return;
	const config = state.eggMarket;
	const seals = (n) => `${n} ${Math.abs(n) === 1 ? "selo" : "selos"}`;
	element("seals").textContent = `Selos de Expedição · ${book.seals}`;
	if (!marketData) {
		marketData = { items: [], page: 0, more: false, loading: true };
		market(0);
	}
	const { page, items, more, loading } = marketData;
	updateRows(
		element("market-list"),
		...items.map((item) => {
			const own = item.seller === state.id;
			const row = document.createElement("article");
			const title = document.createElement("strong");
			row.dataset.row = item.listing;
			title.textContent = `${item.rarity} · ${seals(item.price)}`;
			const owner = document.createElement("small");
			owner.textContent = own ? "Seu anúncio" : item.name;
			const buy = document.createElement("button");
			buy.className = "primary";
			const problem = own
				? "Anunciado"
				: book.seals < item.price
					? "Saldo insuficiente"
					: populationUsed() >= state.housing
						? "Sem vaga"
						: "";
			buy.disabled = !!problem;
			buy.textContent = problem || "Comprar";
			buy.onclick = () => {
				if (
					window.confirm(
						`Comprar o ovo de raridade ${item.rarity} por ${seals(item.price)}?`,
					)
				)
					eggTrade({
						kind: "buy",
						seller: item.seller,
						listing: item.listing,
						price: item.price,
					});
			};
			title.prepend(badge("eggs", item.rarity) ?? "");
			row.append(title, owner, buy);
			return row;
		}),
		items.length
			? ""
			: loading
				? "Carregando anúncios…"
				: "Nenhum anúncio nesta página.",
	);
	element("market-prev").disabled = page === 0;
	element("market-next").disabled = !more;
	element("market-prev").onclick = () => market(page - 1);
	element("market-next").onclick = () => market(page + 1);
	element("market-reload").onclick = () => market(page);
	const available = state.eggs.filter(
		(e) => e.readyAt === null && !book.listings.some((l) => l.egg === e.id),
	);
	const egg = element("trade-egg"),
		priceInput = element("egg-price"),
		send = element("trade-send");
	tradeChoices(
		egg,
		available.map((e) => [
			e.id,
			`Ovo ${state.eggs.indexOf(e) + 1} · ${e.rarity}`,
		]),
		"Sem ovos guardados disponíveis",
	);
	priceInput.max = config.maxPrice;
	function preview() {
		const price = priceInput.valueAsNumber;
		const fee = Math.ceil((price * config.feePercent) / 100);
		const problem =
			!Number.isSafeInteger(price) || price <= fee || price > config.maxPrice
				? "Escolha um preço inteiro que deixe pelo menos 1 selo após a taxa."
				: book.listings.length >= config.maxListings
					? "Limite de anúncios atingido."
					: "";
		element("sale-preview").textContent =
			problem ||
			`Taxa de ${config.feePercent}% · −${seals(fee)}. Você recebe ${seals(price - fee)} quando vender.`;
		send.disabled = !!problem || !egg.value;
		send.onclick = () => eggTrade({ kind: "list", egg: egg.value, price, fee });
	}
	priceInput.oninput = preview;
	preview();
	updateRows(
		element("trade-offers"),
		...book.listings.map((l) => {
			const row = document.createElement("article");
			row.dataset.row = l.id;
			row.textContent = `${l.rarity} · ${seals(l.price)} · Taxa ${l.fee} · Líquido ${seals(l.price - l.fee)} `;
			const close = document.createElement("button");
			close.textContent = "Retirar anúncio";
			close.onclick = () => eggTrade({ kind: "cancel", listing: l.id });
			row.append(close);
			return row;
		}),
	);
	element("trade-history").replaceChildren(
		...book.history.map((h) => {
			const line = document.createElement("li");
			const label = h.listing
				? h.sent
					? `Venda · ${h.sent} · ${seals(h.price)} · Taxa ${h.fee} · Líquido ${seals(h.seals)}`
					: `Compra · ${h.received} · ${seals(h.price)}`
				: `Troca · ${h.sent} por ${h.received}`;
			line.textContent = `${new Date(h.at).toLocaleString("pt-BR")} · ${h.other} · ${label}`;
			return line;
		}),
	);
}

function populationUsed() {
	return state.creatures.length + state.eggs.length + state.nests.length;
}
function sameTile(a, b) {
	return a?.x === b.x && a?.y === b.y;
}
function siteId(b) {
	return `${b.x},${b.y}`;
}
function clockTime(t) {
	return new Date(t).toLocaleTimeString("pt-BR");
}
function facilityJob(b) {
	return (
		state.nests.find((n) => sameTile(n, b)) ??
		state.eggs.find((e) => sameTile(e.incubator, b))
	);
}
function renderFacility(building) {
	const panel = element("facility");
	panel.hidden = moving || !["ninho", "incubadora"].includes(building?.type);
	if (panel.hidden) return;
	const { x, y, level } = building;
	const nest = building.type === "ninho";
	const job = facilityJob(building);
	const status = element("facility-status");
	element("facility-title").textContent =
		`${nest ? "Ninho" : "Incubadora"} (${x}, ${y}) · N${level}`;
	element("choose-parents").hidden = !nest || !!job;
	element("incubation").hidden = nest || !!job;
	if (job) {
		status.textContent = nest
			? `Reprodutor no ninho. Ovo pronto às ${clockTime(job.finishesAt)}.`
			: `Ovo ${job.rarity} em incubação até ${clockTime(job.readyAt)}.`;
		return;
	}
	const rules = state.genetics.rules;
	if (nest) {
		const pct = rules.nestDiscountPercent;
		status.textContent =
			`Livre · Redução de ${pct[level - 1]}% no tempo de geração.` +
			(level < pct.length ? ` Próximo nível: ${pct[level]}%.` : "");
		element("choose-parents").onclick = () => {
			element("nest").value = siteId(building);
			showChances();
			element("breeding-panel").scrollIntoView({ block: "center" });
			element("parent-a").focus({ preventScroll: true });
		};
		return;
	}
	const pick = element("stored-egg");
	const options = state.eggs.flatMap((e, i) =>
		e.readyAt === null && !state.exchange.listings.some((o) => o.egg === e.id)
			? [
					[
						e.id,
						`Ovo ${i + 1} · ${e.rarity} · ${rules.incubationMs[e.rarity] / 60000} min`,
					],
				]
			: [],
	);
	tradeChoices(pick, options, "Sem ovos disponíveis");
	status.textContent = options.length
		? rules.version >= 6
			? "A espécie determina a classe ao nascer."
			: "Atualize o servidor para habilitar classes fixas."
		: "Gere um ovo no ninho, compre no mercado ou retire um anúncio.";
	element("incubate").disabled = !options.length;
	element("incubate").onclick = () =>
		sendAction({ type: "incubate", egg: pick.value, x, y });
}

function socialButton(text, action) {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = text;
	button.onclick = action;
	return button;
}
function visitControls(row, player) {
	row.append(
		socialButton(player.allowed ? "Revogar" : "Permitir visita", () =>
			permission(player.id, !player.allowed),
		),
	);
	if (player.canVisit)
		row.append(socialButton("Visitar", () => visit(player.id)));
}
function renderSocial() {
	const panel = element("social-panel");
	panel.hidden =
		!state?.social ||
		!world.players.some((p) => typeof p.allowed === "boolean");
	if (panel.hidden) return;
	const { links, notifications, blocked = [] } = state.social;
	element("blocked-count").textContent = `Bloqueados · ${blocked.length}`;
	updateRows(
		element("blocked"),
		...blocked.map((b) => {
			const row = document.createElement("div");
			row.className = "player";
			row.dataset.row = b.peer;
			row.append(
				b.name,
				socialButton("Desbloquear", () =>
					social({ kind: "unblock", target: b.peer }),
				),
			);
			return row;
		}),
	);
	for (const row of Array.from(element("chat-lines").children))
		if (blocked.some((b) => b.peer === row.dataset.author)) row.remove();
	const friends = links.filter((l) => l.status === "friend");
	const invitations = links.filter((l) => l.status !== "friend");
	const online = new Map(world.players.map((p) => [p.id, p]));
	element("friend-count").textContent =
		`· ${friends.filter((f) => online.has(f.peer)).length}/${friends.length} online`;
	function entry(link) {
		const row = document.createElement("div"),
			name = document.createElement("strong"),
			status = document.createElement("small");
		row.className = "player";
		row.dataset.row = link.id;
		name.textContent = link.name;
		const peer = online.get(link.peer);
		row.append(name, status);
		function respond(kind, label) {
			row.append(
				socialButton(label, () => {
					if (
						kind === "remove" &&
						!window.confirm(
							`Remover ${link.name} dos amigos e encerrar as visitas entre vocês?`,
						)
					)
						return;
					social({ kind, link: link.id, target: link.peer });
				}),
			);
		}
		if (link.status === "incoming") {
			status.textContent = "Convite recebido";
			respond("accept", "Aceitar");
			respond("decline", "Recusar");
		} else if (link.status === "outgoing") {
			status.textContent = "Convite enviado";
			respond("cancel", "Cancelar");
		} else {
			status.textContent = peer ? `Online · Nível ${peer.level}` : "Offline";
			if (peer) visitControls(row, peer);
			respond("remove", "Remover");
		}
		moderation(row, link.peer, link.name);
		return row;
	}
	updateRows(element("invites"), ...invitations.map(entry));
	updateRows(element("friends"), ...friends.map(entry));
	const unread = notifications.filter((n) => !n.read).length;
	element("notification-count").textContent = unread
		? `Notificações · ${unread} por ler`
		: "Notificações";
	element("read-alerts").hidden = !unread;
	element("read-alerts").onclick = () =>
		social({ kind: "read", through: notifications[0].id });
	element("alerts").replaceChildren(
		...notifications.map((n) => {
			const item = document.createElement("li"),
				date = document.createElement("small");
			date.textContent = new Date(n.at).toLocaleString("pt-BR");
			item.classList.toggle("unread", !n.read);
			item.append(n.text, date);
			return item;
		}),
		notifications.length ? "" : "Nenhuma notificação.",
	);
}

function moderation(row, target, name, line) {
	row.append(
		socialButton("Bloquear", () => {
			if (
				window.confirm(
					`Bloquear ${name}? Isso encerra a amizade, os convites e as visitas entre vocês.`,
				)
			)
				social({ kind: "block", target });
		}),
		socialButton("Denunciar", () => {
			const dialog = element("report-dialog");
			element("report-name").textContent = `Denunciar ${name}`;
			element("evidence").textContent = line
				? `A mensagem será enviada para revisão. “${line.text}”`
				: "A denúncia será registrada sem mensagem.";
			dialog.returnValue = "";
			element("report-reason").selectedIndex = 0;
			dialog.onclose = () => {
				if (dialog.returnValue === "send")
					report(target, element("report-reason").value, line?.id);
			};
			dialog.showModal();
		}),
	);
}
element("chat-form").onsubmit = (e) => {
	e.preventDefault();
	const text = element("chat-text").value.trim();
	if (text) chat(text);
};
element("ranking").ontoggle = () => {
	if (element("ranking").open) ranking();
};
element("reload-ranking").onclick = ranking;

function setupSound() {
	const enabled = element("sound-enabled");
	const effectsVolume = element("sound-volume");
	const musicVolume = element("music-volume");
	const toggle = element("music-toggle");
	const status = element("sound-status");
	let buffer, source, musicGain;
	let started = 0;
	let offset = 0;
	let request = 0;
	const key = "habitarium.sound.v1";
	function save() {
		try {
			localStorage.setItem(
				key,
				JSON.stringify({
					enabled: enabled.checked,
					effects: effectsVolume.valueAsNumber,
					music: musicVolume.valueAsNumber,
				}),
			);
		} catch {
			// Storage can be disabled. The controls still work for this session.
		}
	}
	try {
		const saved = JSON.parse(localStorage.getItem(key));
		if (saved) {
			enabled.checked = saved.enabled === true;
			if (Number.isFinite(saved.effects))
				effectsVolume.valueAsNumber = saved.effects;
			if (Number.isFinite(saved.music)) musicVolume.valueAsNumber = saved.music;
		}
	} catch {
		// Use the markup defaults if preferences are unavailable.
	}
	musicVolume.oninput = () => {
		if (musicGain) musicGain.gain.value = musicVolume.valueAsNumber / 100;
		save();
	};
	effectsVolume.oninput = save;

	// One short interface tone per update, even when several resources arrive.
	const frequencies = {
		gain: 480,
		building: 250,
		egg: 720,
		creature: 620,
		level: 850,
	};
	let context;
	let last = -1;
	function signal(kind) {
		if (!enabled.checked || document.hidden || context?.state !== "running")
			return;
		const now = context.currentTime;
		const volume = effectsVolume.valueAsNumber / 100;
		if (!volume || now - last < 0.2) return;
		last = now;
		const tone = context.createOscillator();
		const gain = context.createGain();
		const hz = frequencies[kind];
		tone.type = kind === "building" ? "triangle" : "sine";
		tone.frequency.setValueAtTime(hz, now);
		tone.frequency.exponentialRampToValueAtTime(
			hz * (kind === "building" ? 0.55 : 1.35),
			now + 0.09,
		);
		gain.gain.setValueAtTime(0, now);
		gain.gain.linearRampToValueAtTime(volume * 0.13, now + 0.008);
		gain.gain.exponentialRampToValueAtTime(0.00001, now + 0.17);
		tone.connect(gain).connect(context.destination);
		tone.start(now);
		tone.stop(now + 0.18);
	}
	async function unlock() {
		if (!enabled.checked || context?.state === "running") return;
		try {
			context ??= new AudioContext();
			await context.resume();
		} catch {
			enabled.checked = false;
			save();
			status.textContent =
				"O navegador não conseguiu ativar os efeitos sonoros.";
		}
	}
	enabled.onchange = async () => {
		save();
		if (enabled.checked) {
			status.textContent = "";
			await unlock();
			signal("gain");
		}
	};
	// A saved opt-in still needs a user gesture after a page reload.
	document.addEventListener("click", unlock);
	effectsVolume.onchange = () => signal("gain");

	function pause() {
		request++;
		if (source) {
			offset = (context.currentTime - started) % buffer.duration;
			source.stop();
			source.disconnect();
			source = null;
		}
		toggle.textContent = "Reproduzir";
		toggle.disabled = false;
		status.textContent = "";
	}
	document.addEventListener("visibilitychange", () => {
		if (document.hidden) pause();
	});
	// Loop the decoded PCM buffer at the sample boundary.
	async function playTheme(id) {
		context ??= new AudioContext();
		await context.resume();
		if (id !== request) return;
		if (!buffer) {
			const response = await fetch("/assets/astounding-habitarium.mp3");
			if (!response.ok) throw new Error("Música indisponível");
			buffer = await context.decodeAudioData(await response.arrayBuffer());
		}
		if (id !== request) return;
		if (!musicGain) {
			musicGain = context.createGain();
			musicGain.connect(context.destination);
		}
		musicGain.gain.value = musicVolume.valueAsNumber / 100;
		source = context.createBufferSource();
		source.buffer = buffer;
		source.loop = true;
		source.connect(musicGain);
		started = context.currentTime - offset;
		source.start(0, offset);
	}
	toggle.onclick = async () => {
		if (source) return pause();
		const id = ++request;
		toggle.disabled = true;
		status.textContent = "Carregando música…";
		try {
			await playTheme(id);
			if (id !== request) return;
			status.textContent = "";
			toggle.textContent = "Pausar";
		} catch {
			if (id === request)
				status.textContent = "O navegador não conseguiu reproduzir a música.";
		} finally {
			if (id === request) toggle.disabled = false;
		}
	};
	return { signal, pause };
}

let guidedTool = null;
const mapViewport = canvas.parentElement;
function buildAt(tile) {
	sendAction({ type: "build", x: tile.x, y: tile.y, building: tool });
}
mapViewport.addEventListener("keydown", (event) => {
	if (!state || event.altKey || event.ctrlKey || event.metaKey) return;
	if (event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey)) {
		event.preventDefault();
		const active = state.creatures.find((c) => c.id === selectedCreatureId);
		const c =
			!selected || sameTile(active?.position, selected)
				? active
				: state.creatures.find((c) => sameTile(c.position, selected));
		if (c) return openCreatureMenu(c.id, buildingScreen(c.position));
		const b = state.buildings.find((b) =>
			selected ? sameTile(b, selected) : b.type === "centro",
		);
		if (b) openBuildingMenu(b, buildingScreen(b));
		return;
	}
	if (event.key === "Escape") {
		document.querySelector('[data-tool="select"]').click();
		return;
	}
	if (moving) return;
	if (walkOrder && selected && event.key === "Enter") {
		event.preventDefault();
		if (!event.repeat) orderWalk(selected);
		return;
	}
	if (event.key === "Enter" && selected && tool !== "select") {
		event.preventDefault();
		if (!event.repeat) buildAt(selected);
		return;
	}
	const delta = {
		ArrowLeft: [-1, 0],
		ArrowRight: [1, 0],
		ArrowUp: [0, -1],
		ArrowDown: [0, 1],
	}[event.key];
	if (!delta) return;
	event.preventDefault();
	const from = selected ?? state.buildings.find((b) => b.type === "centro");
	if (!from) return;
	selected = {
		x: Math.min(COLS - 1, Math.max(0, from.x + delta[0])),
		y: Math.min(ROWS - 1, Math.max(0, from.y + delta[1])),
	};
	renderSelection();
	draw();
	if (mapViewport.classList.contains("zoomed")) {
		const p = iso(selected.x, selected.y);
		mapViewport.scrollTo(
			(p.x * canvas.clientWidth) / 960 - mapViewport.clientWidth / 2,
			((p.y + 16) * canvas.clientHeight) / 650 - mapViewport.clientHeight / 2,
		);
	}
});

let guideOwner;
function renderGuide(view) {
	const guide = element("guide");
	const house = view?.objectives.find((g) => g.id === "shelter");
	const lab = view?.objectives.find((g) => g.id === "lab");
	const research = view?.projects.find((r) => r.id === "logistics");
	guide.hidden = !(house && lab && research);
	if (guide.hidden) return;
	const count =
		Number(house.claimed) + Number(lab.claimed) + Number(research.done);
	if (guideOwner !== state.id) {
		guideOwner = state.id;
		guide.open = count < 3;
	}
	const write = (id, value) => {
		const node = element(id);
		if (node.textContent !== value) node.textContent = value;
	};
	write("guide-count", `${count} de 3`);
	const action = element("guide-action");
	function show(title, tip, label, run) {
		write("guide-title", title);
		write("guide-tip", tip);
		action.hidden = !run;
		write("guide-action", label ?? "");
		action.onclick = run ?? null;
	}
	function missing(cost) {
		const needed = Object.entries(cost).filter(
			([key, value]) => value > state.resources[key],
		);
		if (!needed.length) return false;
		const list = needed
			.map(([key, value]) => `${value - state.resources[key]} ${key}`)
			.join(", ");
		show(
			"Complete o estoque",
			`Ainda falta reunir ${list}. Selecione um trabalhador e escolha a tarefa de coleta.`,
			"Ver criaturas",
			() => {
				element("worker-panel").scrollIntoView({ block: "center" });
				element("creatures")
					.querySelector("button")
					?.focus({ preventScroll: true });
			},
		);
		return true;
	}
	for (const goal of [house, lab]) {
		if (goal.claimed) continue;
		if (goal.completed) {
			return show(
				goal.title,
				"A construção está pronta. Resgate a recompensa para avançar de nível.",
				`Receber ${goal.xp} XP`,
				() => sendAction({ type: "claim", goal: goal.id }),
			);
		}
		return offerBuilding(goal);
	}
	function offerBuilding(goal) {
		const cost = state.costs[goal.building];
		if (missing(cost)) return;
		const benefit =
			goal === house
				? "A casa aumenta o limite da população."
				: "O laboratório permite pesquisar melhorias.";
		show(
			goal.title,
			`${benefit} Custo de ${price(cost)}. Toque na grama livre ou use as setas e Enter no mapa.`,
			"Escolher terreno",
			() => {
				document.querySelector(`[data-tool="${goal.building}"]`).click();
				guidedTool = goal.building;
				mapViewport.focus({ preventScroll: true });
				mapViewport.scrollIntoView({ block: "center" });
			},
		);
	}
	if (research.done)
		return show(
			"Primeiros passos concluídos",
			"Selecione um trabalhador, carregador ou reprodutor e consulte Pesquisa e evolução para ver a próxima melhoria.",
		);
	if (!lab.completed) return offerBuilding(lab);
	if (!research.available)
		return show(
			"Prepare a pesquisa",
			`Alcance o nível ${research.level} da colônia e o nível ${research.lab} do laboratório. Consulte as metas em Progresso da colônia.`,
			"Ver metas",
			() => element("goals").scrollIntoView({ block: "center" }),
		);
	if (missing(research.cost)) return;
	show(
		`Pesquise ${research.title}`,
		`${research.description}. Custo de ${price(research.cost)}.`,
		"Pesquisar Logística",
		() => sendAction({ type: "research", project: research.id }),
	);
}
