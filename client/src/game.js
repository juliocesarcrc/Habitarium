import { pairBonus, pairCost, pairTime, pairWeights, pairMutation } from "../../shared/src/pair.js";
import { drawLandscape } from "./landscape.js";
import { activities, creatureSkin, appearances, mapArt } from "./sprites.js";
import { pickCreature, setupCamera, sampleTrail, spriteView } from "./camera.js";
import {
	badge,
	loadArt,
	paint,
	colonyCues,
	mapEffects,
	workCountdown,
} from "./art.js";
import { connect } from "./network.js";
import { explorationPanel } from "./exploration.js";
import { colonyTutorial } from "./tutorial.js";
const effects = mapEffects(iso);
const element = (id) => document.getElementById(id);
const confirmation = element("confirm-action");
function confirmAction(title, message, note, label, accept) {
	if (!synced || confirmation.open) return;
	element("confirm-title").textContent = title;
	element("confirm-message").textContent = message;
	element("confirm-note").textContent = note;
	const button = element("confirm-accept");
	button.textContent = label;
	button.onclick = () => {
		if (!confirmation.open || !synced) return;
		confirmation.close();
		accept();
	};
	confirmation.showModal();
}
const sound = setupSound();
let synced = false;
const canvas = document.getElementById("world");
const mapViewport = canvas.parentElement;
function mapLayer() {
	const layer = document.createElement("canvas");
	layer.setAttribute("aria-hidden", "true");
	layer.style.cssText = "position:absolute;top:0;left:0;pointer-events:none";
	return layer;
}
const structures = mapLayer();
const sprites = mapLayer();
mapViewport.after(structures, sprites);
const ctx = sprites.getContext("2d");
const TILE_W = 64,
	TILE_H = 32;
function mapScale(map) {
	return Math.min(1, 14 / map.terrain.length);
}
function fitMap(context, map) {
	const scale = mapScale(map);
	context.translate(mapOrigin.x * (1 - scale), mapOrigin.y * (1 - scale));
	context.scale(scale, scale);
}
function worldPoint({x, y}) {
	if (!state) return {x, y};
	const scale = mapScale(state);
	return {x: mapOrigin.x + (x - mapOrigin.x) / scale, y: mapOrigin.y + (y - mapOrigin.y) / scale};
}
function screenPoint(x, y) {
	const scale = mapScale(state);
	return {x: mapOrigin.x + (x - mapOrigin.x) * scale, y: mapOrigin.y + (y - mapOrigin.y) * scale};
}
const mapOrigin = { x: canvas.width / 2, y: 78 };
const icons = {
	centro: "⌂",
	casa: "⌂",
	deposito: "▤",
	laboratorio: "⚗",
	cabana: "☾",
	torre: "♜",
	posto: "⚑",
	ninho: "◉",
	incubadora: "◇",
};
const speciesEmoji = {
	Lumifox: "🦊",
	Musguito: "🌿",
	Aquafin: "🐟",
	Brasecub: "🐾",
	Cristalume: "🦉",
	Ametilo: "💜",
	Estelisco: "✨",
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
		const icon = badge("colony", btn.dataset.tool, 48);
		if (icon) {
			btn.firstChild.textContent = btn.firstChild.textContent.slice(1);
			btn.prepend(icon);
		}
	}
	if (state) renderUI();
	if (buildingMenu.open && !element("nest-parents").hidden)
		showChances(selectedNest());
	if (buildingMenu.open && !element("incubation").hidden) renderIncubation();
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
		wild.update(state);
		updateFish(msg.fishing, previous);
		if (pendingBuild && state.nextCommand !== pendingBuild.command) {
			const request = pendingBuild;
			pendingBuild = null;
			if (tool === request.building && state.buildings.some(
				(b) => b.type === request.building && sameTile(b, request),
			)) {
				document.querySelector('[data-tool="select"]').click();
				notice("Construção concluída. Modo de seleção.");
			}
		}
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
		tutorial.update(state);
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
	if (msg.type === "ranking") renderRanking(msg.items);
	if (msg.type === "error" && rankingDialog.open)
		element("ranking-status").textContent = msg.message;
	if (msg.type === "chat") {
		const box = element("chat-lines"),
			row = document.createElement("div"),
			body = document.createElement("span");
		const own = msg.line.author === state.id;
		const follow = own || box.scrollHeight - box.clientHeight - box.scrollTop < 8;
		row.className = own ? "chat-line own" : "chat-line";
		row.dataset.author = msg.line.author;
		const author = document.createElement("strong");
		author.textContent = msg.line.name;
		body.textContent = msg.line.text;
		row.append(author, ": ", body);
		if (!own) {
			const more = socialButton("•••", (event) => openChatMenu(msg.line, event.currentTarget));
			more.className = "chat-more";
			more.setAttribute("aria-label", `Opções da mensagem de ${msg.line.name}`);
			more.setAttribute("aria-haspopup", "dialog");
			row.append(more);
		} else if (element("chat-text").value.trim() === msg.line.text)
			element("chat-text").value = "";
		box.append(row);
		if (!own && element("chat-room").classList.contains("minimized")) {
			element("chat-toggle").classList.add("unread");
			element("chat-toggle").setAttribute("aria-label", "Abrir chat geral com novas mensagens");
		}
		if (box.childElementCount > 30) box.firstElementChild.remove();
		if (follow) box.scrollTop = box.scrollHeight;
	}
	if (msg.type === "reported" || msg.type === "error" || msg.type === "notice")
		element("community-status").textContent = msg.message;
	if (chatMenu.open && ["notice", "error", "reported"].includes(msg.type))
		element("chat-feedback").textContent = msg.message;
	if (
		(msg.type === "notice" || msg.type === "error") &&
		element("egg-trades").open
	)
		element("market-status").textContent = msg.message;
	if (msg.type === "market") {
		marketData = msg;
		renderTrades();
	}
	if (msg.type === "error") pendingBuild = null;
	if (msg.type === "offline") {
		if (pendingBuild) document.querySelector('[data-tool="select"]').click();
		confirmation.close();
		synced = false;
		tutorial.reset();
		workClocks.clear();
		clearInterval(workTimer);
		buildingMenu.close();
		creatureMenu.close();
		walkOrder = null;
		effects.clear();
		travel.clear();
		dragPreview = null;
		draw();
		document.getElementById("visit").close();
		marketData = null;
		chatMenu.close();
		element("chat-lines").replaceChildren();
		resetChatPanel();
		element("chat-text").value = "";
		element("chat-room").hidden = true;
		element("report-dialog").close();
		element("fusion-dialog").close();
		element("delete-egg-dialog").close();
		element("egg-inventory").close();
		bestiaryDialog.close();
		expeditionDialog.close();
		wild.reset();
		friendsDialog.close();
		element("community-status").textContent = "";
		rankingDialog.close();
		fishAlbum.close();
		fishing = null;
		element("open-fish").hidden = true;
		researchDialog.close();
		evolutionDialog.close();
		missionsDialog.close();
		buildDialog.close();
		guide.close();
		workerPanel.close();
		element("egg-trades").close();
		selectedEggId = null;
	}
	if (msg.message) notice(msg.message);
});
let noticeTimer;
function notice(text) {
	const status = element("notice");
	status.textContent = text;
	clearTimeout(noticeTimer);
	noticeTimer = setTimeout(() => { status.textContent = ""; }, 4500);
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
	const { width, height, centerY } = mapArt.tile;
	if (paint(ctx, "terrain", tile, p.x - width / 2, p.y + centerY - height / 2, width, height)) {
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
	const size = b.type === "centro" ? mapArt.building.centerSize : mapArt.building.size;
	if (paint(ctx, "colony", b.type, p.x - size / 2, p.y + mapArt.building.bottom - size, size)) {
		if (b.upgradeEndsAt || b.level > 1) {
			ctx.save();
			ctx.fillStyle = "#442323";
			ctx.beginPath();
			ctx.arc(p.x + 17, p.y + 18, 8, 0, 2 * Math.PI);
			ctx.fill();
			ctx.fillStyle = "#ffe397";
			ctx.font = "bold 11px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(b.upgradeEndsAt ? "⌛" : String(b.level), p.x + 17, p.y + 22);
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
			cabana: "#354caa",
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
	ctx.save();
	fitMap(ctx, map);
	const side = map.terrain.length;
	ctx.imageSmoothingQuality = "high";
	for (let s = 0; s < side * 2 - 1; s++)
		for (let x = 0; x < side; x++) {
			const y = s - x;
			if (y >= 0 && y < side) drawTile(ctx, map, x, y);
		}
	drawLandscape(ctx, map.terrain, iso);
	// Visits have a single canvas. The playable map has a separate zoom layer.
	if (map !== state) drawStructures(ctx, map);
	ctx.restore();
}
function drawStructures(ctx, map) {
	for (const source of map.sources ?? []) {
		const p = iso(source.x, source.y);
		ctx.save();
		if (source.resource === "cristal" && map.mine?.stock === 0)
			ctx.globalAlpha = 0.5;
		const painted = paint(
			ctx,
			"colony",
			source.resource,
			p.x - mapArt.source.size / 2,
			p.y + mapArt.source.bottom - mapArt.source.size,
			mapArt.source.size,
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
let animation = 0;
function draw() {
	if (!state) return;
	drawMap(canvas.getContext("2d"), state);
	drawViewport();
}
function drawSleep(p, now) {
	ctx.save();
	ctx.textAlign = "center";
	ctx.lineJoin = "round";
	ctx.lineWidth = 3;
	ctx.strokeStyle = "#fff9db";
	ctx.fillStyle = "#393678";
	for (let i = 0; i < 3; i++) {
		const t = (now / 2400 + i / 3) % 1;
		const x = p.x + 6 + 12 * t + Math.sin(t * 6) * 2;
		const y = p.y - 10 - 27 * t;
		ctx.globalAlpha = Math.min(1, 6 * t, 5 * (1 - t));
		ctx.font = `900 ${Math.round(10 + 6 * t)}px sans-serif`;
		ctx.strokeText("z", x, y);
		ctx.fillText("z", x, y);
	}
	ctx.restore();
}
let sleepTimer;
mapViewport.addEventListener("scroll", drawViewport, { passive: true });
window.addEventListener("resize", drawViewport);
const spriteResize = new ResizeObserver(drawViewport);
spriteResize.observe(canvas);
spriteResize.observe(mapViewport);
function drawViewport() {
	if (!state) return;
	const width = mapViewport.clientWidth;
	const height = mapViewport.clientHeight;
	if (!width || !height) return;
	const { left, top } = mapViewport.getBoundingClientRect();
	const view = spriteView(
		{ left, top, width, height },
		canvas.getBoundingClientRect(),
		window.devicePixelRatio,
	);
	for (const layer of [structures, sprites]) {
		if (layer.width !== view.width) layer.width = view.width;
		if (layer.height !== view.height) layer.height = view.height;
		if (layer.style.width !== `${width}px`) layer.style.width = `${width}px`;
		if (layer.style.height !== `${height}px`) layer.style.height = `${height}px`;
		const context = layer.getContext("2d");
		context.setTransform(view.scaleX, 0, 0, view.scaleY, view.x, view.y);
		context.imageSmoothingQuality = "high";
		fitMap(context, state);
	}
	const buildings = structures.getContext("2d");
	clearLayer(buildings);
	drawStructures(buildings, state);
	drawCreatures();
}
function clearLayer(context) {
	context.save();
	context.resetTransform();
	context.clearRect(0, 0, context.canvas.width, context.canvas.height);
	context.restore();
}
function drawCreatures() {
	if (!state) return;
	clearTimeout(sleepTimer);
	const now = performance.now();
	let sleeping = false;
	creatureTargets.length = 0;
	clearLayer(ctx);
	ctx.save();
	const groups = new Map();
	for (const c of state.creatures) {
		if (state.adventure?.run?.party.some(u => u.id === c.id)) continue;
		if (!c.position) continue;
		const motion = travel.get(c.id);
		if (motion) {
			const pose = sampleTrail(motion.path, now - motion.start, mapArt.walk.durationMs);
			if (pose) {
				groups.set(c.id, [{ ...c, position: pose, pose }]);
				continue;
			}
			travel.delete(c.id);
		}
		const key = c.position.y * state.terrain.length + c.position.x;
		if (!groups.has(key)) groups.set(key, []);
		groups.get(key).push(c);
	}
	const indicators = [];
	for (const group of groups.values()) {
		const c = group.find((c) => c.id === selectedCreatureId) ?? group[0];
		const p = iso(c.position.x, c.position.y);
		const centerY = p.y + mapArt.creature.centerY;
		const diameter = mapArt.creature.size;
		creatureTargets.push({
			x: p.x,
			y: centerY,
			ids: group.map((member) => member.id),
		});
		if (c.id === selectedCreatureId) {
			ctx.beginPath();
			ctx.arc(p.x, centerY, diameter / 2 + 2, 0, 2 * Math.PI);
			ctx.strokeStyle = "#205438";
			ctx.lineWidth = 2;
			ctx.stroke();
			ctx.lineWidth = 1;
		}
		const asleep = c.activity === "resting" && !c.pose;
		if (asleep) {
			sleeping = true;
			const breath = reducedMotion.matches ? 0 : Math.sin(now / 480 + p.x);
			ctx.save();
			ctx.translate(p.x, p.y + mapArt.creature.sleepPivotY);
			ctx.rotate(-0.16);
			ctx.scale(1.05, 0.79 + 0.04 * breath);
			ctx.translate(-p.x, -p.y - mapArt.creature.sleepPivotY);
		}
		let animated = false;
		if (c.pose && Object.hasOwn(appearances, c.species)) {
			ctx.save();
			ctx.translate(p.x, centerY);
			if (c.pose.right) ctx.scale(-1, 1);
			// Os quadros originais têm margens maiores que os dos guerreiros.
			const size = appearances[c.species].role === "guerreiro" ? mapArt.walk.warriorSize : mapArt.walk.size;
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
			!paint(ctx, "creatures", c.species, p.x - diameter / 2, centerY - diameter / 2, diameter)
		) {
			const meta = speciesData[c.species] || { color: "#83b99a" };
			ctx.fillStyle = meta.color;
			ctx.beginPath();
			ctx.arc(p.x, centerY, 10, 0, Math.PI * 2);
			ctx.fill();
			ctx.font = "16px sans-serif";
			ctx.textAlign = "center";
			ctx.fillText(speciesEmoji[c.species] || "✦", p.x, p.y + 2);
		}
		if (asleep) {
			ctx.restore();
			drawSleep(p, reducedMotion.matches ? 400 : now);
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
		const t = dropTile(point.x, point.y),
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
	ctx.restore();
	if (sleeping && !document.hidden && !reducedMotion.matches && !travel.size && !showingEffects)
		sleepTimer = setTimeout(drawCreatures, 80);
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
	renderExpansion();
	renderExpedition();
	renderProgression();

	document.getElementById("resources").innerHTML = Object.entries(
		resourceLabels,
	)
		.map(
			([k, v]) =>
				`<div class="resource" title="${v[1]}"><span aria-hidden="true">${v[0]}</span><b>${v[1]}</b><strong>${state.resources[k] || 0}<small>/${state.capacity}</small></strong></div>`,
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
	element("open-creatures").hidden = !hasWorkers;
	if (!hasWorkers) workerPanel.close();
	element("open-eggs").hidden = !hasGenetics;
	element("open-fusion").hidden = !hasGenetics;
	element("open-bestiary").hidden = !hasGenetics;
	if (!hasGenetics) bestiaryDialog.close();
	if (hasWorkers) renderCreatures();
	renderPlayers();
	if (!hasGenetics) return;
	if (element("fusion-dialog").open) showFusion();
	renderEggs();
	if (bestiaryDialog.open) renderBestiary();
}
function renderPlayers() {
	renderTrades();
	renderSocial();
	const dialog = document.getElementById("visit");
	if (
		dialog.open &&
		!state?.social?.links.some((l) => l.peer === dialog.dataset.owner && l.status === "friend" && l.canVisit) &&
		!world.players.some((p) => p.id === dialog.dataset.owner && p.canVisit)
	)
		dialog.close();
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
function dropTile(x, y) {
	const cabin = state.buildings.find((b) => {
		if (b.type !== "cabana") return false;
		const p = iso(b.x, b.y);
		return Math.abs(x - p.x) <= 22 && y >= p.y - 22 && y <= p.y + 20;
	});
	return cabin ? { x: cabin.x, y: cabin.y } : tileAt(x, y);
}
function cabinAt(t) {
	return state.buildings.find((b) => b.type === "cabana" && sameTile(b, t));
}
function dropError(c, t) {
	if (c?.activity === "nesting") return "Aguarde a conclusão do ninho.";
	const cabin = cabinAt(t);
	if (cabin) return occupiedCabin(cabin) ? "Cabana ocupada. Aguarde a criatura acordar." : "Energia completa.";
	return "Escolha grama livre. Apenas trabalhadores coletam em fontes.";
}
function canDrop(c, t) {
	const cabin = cabinAt(t);
	if (cabin) return c && c.activity !== "nesting" && c.energy < c.maxEnergy && !occupiedCabin(cabin);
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
		const target = dropTile(point.x, point.y);
		if (!canDrop(c, target)) return notice(dropError(c, target));
		selectCreature(id);
		sendAction({ type: "walk", creature: id, ...target });
	},
};
setupCamera(
	canvas,
	draw,
	({ x: px, y: py }) => {
		if (!state) return;
		if (walkOrder) return orderWalk(dropTile(px, py));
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
		if (t.x < 0 || t.y < 0 || t.x >= state.terrain.length || t.y >= state.terrain.length) return;
		if (moving && selected) {
			sendAction({ type: "move", ...selected, toX: t.x, toY: t.y });
			moving = false;
		} else if (tool !== "select") {
			buildAt(t);
		} else {
			const facility = state.buildings.find(
				(b) => sameTile(b, t),
			);
			if (facility) return openBuildingMenu(facility, buildingScreen(facility));
		}
		selected = t;
		renderSelection();
		draw();
	},
	creatureDrag,
	openMapMenu,
	worldPoint,
);
const buildDialog = element("build-dialog");
const buildButton = element("open-build");
buildButton.onclick = () => buildDialog.showModal();
function renderExpansion() {
	const offer = state.expansion;
	element("expansion").hidden = !offer;
	if (!offer) return;
	const n = state.terrain.length;
	element("expansion-size").textContent = `${n} × ${n} → ${n + 1} × ${n + 1} · +${2 * n + 1} células`;
	element("expansion-source").textContent = offer.guaranteed
		? "Novo ponto de coleta garantido nesta expansão."
		: `Pode surgir um ponto de coleta. A cada ${offer.interval} expansões, um é garantido.`;
	const cost = (id, name, balance, price) => {
		const item = element(id);
		item.textContent = `${name} · ${price}/${balance}`;
		item.classList.toggle("short", balance < price);
	};
	cost("expansion-seals", "Selos", state.exchange.seals, offer.seals);
	cost("expansion-crystals", "Cristais", state.resources.cristal, offer.crystals);
	const button = element("expand-map");
	button.disabled = state.exchange.seals < offer.seals || state.resources.cristal < offer.crystals;
	button.textContent = button.disabled ? "Saldo insuficiente" : "Expandir mapa";
}
element("expand-map").onclick = () => {
	if (!synced || !buildDialog.open || !state?.expansion) return;
	const { seals, crystals, step } = state.expansion;
	const n = state.terrain.length + 1;
	confirmAction("Expandir mapa", `Novo tamanho · ${n} × ${n}\nSelos · ${seals}\nCristais · ${crystals}`,
		"O gasto é permanente.", "Expandir", () => {
			if (!buildDialog.open || state.expansion?.step !== step) return;
			buildDialog.close();
			sendAction({ type: "expand", step, confirmed: true });
		});
};
document.querySelectorAll("[data-tool]").forEach((btn) => {
	btn.setAttribute("aria-pressed", String(btn.dataset.tool === tool));
	btn.addEventListener("click", () => {
		if (buildDialog.open) {
			buildDialog.close();
			mapViewport.focus({ preventScroll: true });
		}
		pendingBuild = null;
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
				: `Toque na grama livre para construir ${buildingNames[tool]}.`,
		);
	});
});
element("fusion-confirm").onchange = showFusion;
element("open-fusion").onclick = () => openFusion();
element("fuse").onclick = () => {
	sendAction({
		type: "fuse",
		consumeParents: element("fusion-confirm").checked,
		first: element("fusion-a").value,
		second: element("fusion-b").value,
	});
	element("fusion-dialog").close();
};

function price(cost) {
	if (!Object.values(cost).some(Boolean)) return "Sem custo";
	return Object.entries(cost)
		.map(([resource, amount]) => `${amount} ${resource}`)
		.join(" · ");
}
function openColonyUpgrade() {
	const center = state?.buildings.find((b) => b.type === "centro");
	if (center) openBuildingMenu(center, buildingScreen(center));
}
element("level").onclick = openColonyUpgrade;

function colonyUnlock(target) {
	if (target === 2) return "Libera estruturas N2. Pesquise Logística para evoluir criaturas até N2.";
	if (target === 3) return "Libera estruturas N3 e refino eficiente. Criaturas N3 exigem Logística e laboratório N2.";
	return "Aumenta os limites de construção. O XP excedente fica para o próximo nível.";
}

function durationText(seconds) {
	const minutes = Math.floor(seconds / 60);
	const rest = seconds % 60;
	return [minutes && `${minutes} min`, rest && `${rest} s`].filter(Boolean).join(" ");
}
function renderColonyUpgrade(center) {
	const offer = state.progression?.colonyUpgrade;
	element("colony-upgrade").hidden = !center || !offer;
	if (!center || !offer) return;
	const { cost, target, requiredXp, endsAt, seconds } = offer;
	const button = element("colony-confirm");
	button.hidden = element("colony-cost").hidden = element("colony-price-label").hidden = !!endsAt;
	if (endsAt) {
		element("colony-target").textContent = `Evoluindo para N${target}`;
		element("colony-unlock").textContent = `Conclusão às ${clockTime(endsAt)}. XP e materiais já descontados.`;
		element("colony-xp").textContent = "";
		button.disabled = true;
		return;
	}
	element("colony-target").textContent = `Colônia N${state.level} → N${target}`;
	const { deposits, depositLevel, capacity } = offer.basis;
	const needsStorage = Object.values(cost).some((amount) => amount > state.capacity);
	element("colony-unlock").textContent = [
		`Base de cálculo · Centro + ${deposits} ${deposits === 1 ? "depósito" : "depósitos"} N${depositLevel} (${capacity}).`,
		needsStorage && "Construa ou melhore depósitos para armazenar o custo.",
		`Duração · ${durationText(seconds)}. ${colonyUnlock(target)}`,
	].filter(Boolean).join(" ");
	element("colony-xp").textContent = `XP acumulado · ${state.xp} / ${requiredXp}`;
	const items = Object.entries(cost).map(([key, amount]) => {
		const [fallback, label] = resourceLabels[key];
		const item = document.createElement("li");
		const balance = state.resources[key];
		item.classList.toggle("short", balance < amount);
		item.title = label;
		item.setAttribute("aria-label", `${label}, custo ${amount}, disponível ${balance}`);
		item.append(badge("icons", key, 21) ?? fallback, `${amount}/${balance}`);
		return item;
	});
	element("colony-cost").replaceChildren(...items);
	const short = Object.entries(cost).some(([key, amount]) => state.resources[key] < amount);
	button.disabled = state.xp < requiredXp || short;
	button.textContent = needsStorage ? "Capacidade insuficiente" : state.xp < requiredXp ? "XP insuficiente" : short ? "Materiais insuficientes" : "Evoluir colônia";
	button.onclick = () => {
		if (!synced || button.disabled || !buildingMenu.open) return;
		const materials = Object.entries(cost).map(([key, amount]) => `${resourceLabels[key][1]} · ${amount}`).join("\n");
		confirmAction(`Evoluir colônia para N${target}`, `XP · ${requiredXp}\n${materials}`,
			`Duração · ${durationText(seconds)}. O XP excedente será mantido.`, "Evoluir", () => {
				if (!buildingMenu.open || button.disabled || state.level + 1 !== target) return;
				if (Object.entries(cost).some(([key, amount]) => state.progression.colonyUpgrade.cost[key] !== amount))
					return notice("O custo mudou. Confira a nova oferta no Centro.");
				buildingMenu.close();
				sendAction({ type: "levelUp", target });
			});
	};
}

function buildingLevelLabel(b) {
	return b.type === "centro" ? `Colônia N${state.level}` : `Nível ${b.level}`;
}
function renderSelection() {
	buildButton.classList.toggle("building-active", tool !== "select");
	buildButton.title = tool === "select" ? "Construir" : `Construir · ${buildingNames[tool]}`;
	buildButton.setAttribute("aria-label", buildButton.title);
	for (const [type, cost] of Object.entries(state.costs)) {
		const option = document.querySelector(`[data-tool="${type}"]`);
		const quota = state.buildingQuotas?.[type];
		option.disabled = !!quota && quota.count >= quota.limit;
		option.querySelector("small").textContent = quota
			? `${quota.count}/${quota.limit} · ${option.disabled ? "Limite atingido" : price(cost)}`
			: price(cost);
	}
	const building =
		selected &&
		state.buildings.find((b) => b.x === selected.x && b.y === selected.y);
	if (buildingMenu.open) refreshBuildingMenu(building);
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
			? `${buildingNames[building.type]} · ${buildingLevelLabel(building)}`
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
}
function beginMove() {
	moving = true;
	tool = "select";
	document.querySelectorAll("[data-tool]").forEach((btn) => {
		btn.classList.toggle("active", btn.dataset.tool === "select");
		btn.setAttribute("aria-pressed", String(btn.dataset.tool === "select"));
	});
	notice("Toque na grama livre para mover. Selecionar cancela.");
	renderSelection();
}

const buildingMenu = element("building-menu");
const buildingNames = {
	centro: "Centro da colônia",
	casa: "Casa",
	deposito: "Depósito",
	laboratorio: "Laboratório",
	ninho: "Ninho",
	incubadora: "Incubadora",
	cabana: "Cabana",
	torre: "Torre",
	posto: "Posto de Exploração",
};
let menuTarget;
function buildingScreen(b) {
	const pos = iso(b.x, b.y),
		p = screenPoint(pos.x, pos.y + 12),
		rect = canvas.getBoundingClientRect();
	return {
		x: rect.left + (p.x * rect.width) / 960,
		y: rect.top + (p.y * rect.height) / 650,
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
const guide = element("guide");
const guideButton = element("open-guide");
const tutorial = colonyTutorial(sendAction, price, (building) => {
	openBuildingMenu(building, buildingScreen(building));
	element("building-info").open = true;
});
const expeditionDialog = element("expedition");
const wild = explorationPanel(sendAction, confirmAction);
function openExpedition() {
	if (!state?.expedition) return;
	expeditionDialog.showModal();
	expeditionDialog.scrollTop = 0;
}
element("open-expedition").onclick = openExpedition;
const friendsDialog = element("social-panel");
const friendsButton = element("open-friends");
friendsButton.onclick = () => {
	if (!synced || friendsButton.hidden) return;
	friendsDialog.showModal();
	friendsDialog.scrollTop = 0;
};
const rankingDialog = element("ranking");
const fishAlbum = element("fish-album");
let fishing;
function updateFish(config, previous) {
	if (config) fishing = config;
	if (!fishing) return;
	element("open-fish").hidden = false;
	const caught = state.progress.fish;
	if (previous?.id === state.id && (previous.progress.fish === caught ||
		JSON.stringify(previous.progress.fish) === JSON.stringify(caught))) return;
	const found = fishing.fish.filter(({ id }) => caught[id]);
	const key = `minimun.fish.${state.id}`;
	let seen = previous?.id === state.id ? Object.keys(previous.progress.fish) : [];
	try {
		if (!previous) seen = JSON.parse(localStorage.getItem(key) ?? "[]");
		if (!Array.isArray(seen)) seen = [];
		if (found.length !== seen.length)
			localStorage.setItem(key, JSON.stringify(found.map(({ id }) => id)));
	} catch { /* A coleção permanece no servidor mesmo sem armazenamento local. */ }
	const fresh = found.filter(({ id }) => !seen.includes(id));
	if (fresh.length) notice(`Descoberta na coleção de peixes · ${fresh.map(f => f.name).join(", ")}`);
	if (fishAlbum.open) renderFish();
}
element("open-fish").onclick = () => {
	renderFish();
	fishAlbum.showModal();
	fishAlbum.scrollTop = 0;
};
function renderFish() {
	const caught = state.progress.fish;
	element("fish-total").textContent = `${Object.keys(caught).length}/${fishing.fish.length}`;
	element("fish-info").textContent = `Cada coleta de água tem ${fishing.encounterPercent}% de chance de trazer um peixe. Repetidos também ficam na coleção.`;
	element("fish-grid").replaceChildren(...fishing.fish.map((item, i) => {
		const entry = caught[item.id];
		const card = document.createElement("article");
		card.dataset.rarity = item.rarity;
		const art = document.createElement("span");
		art.className = entry ? "fish-art" : "fish-art unseen";
		// As divisórias da folha de 1254 px variam alguns pixels por linha.
		const row = Math.floor(i / 4);
		const col = i % 4;
		const edges = [[0,315,630,926,1254], [0,315,628,936,1254],
			[0,327,620,930,1254], [0,325,619,925,1254]][row];
		const width = edges[col + 1] - edges[col];
		art.style.backgroundSize = `${125400 / width}% auto`;
		art.style.backgroundPosition = `${edges[col] * 100 / (1254 - width)}% ${row * 100 / 3}%`;
		const name = document.createElement("strong");
		name.textContent = entry ? `${item.name} ×${entry.count}` : `#${i + 1} · ???`;
		const rank = document.createElement("b");
		rank.textContent = item.rarity;
		const habitat = document.createElement("span");
		habitat.textContent = !item.spring ? "Só no lago" : !item.lake ? "Só na fonte" : "Lago e fonte";
		const date = document.createElement("small");
		date.textContent = entry ? `1ª vez · ${new Date(entry.firstAt).toLocaleDateString("pt-BR")}` : "Não encontrado";
		card.append(art, name, rank, habitat, date);
		return card;
	}));
}
const researchDialog = element("research-dialog");
function openResearch() {
	if (!state?.progression) return;
	researchDialog.showModal();
	researchDialog.scrollTop = 0;
}
element("open-research").onclick = openResearch;
const missionsDialog = element("missions-dialog");
function openMissions() {
	if (!state?.progression) return;
	missionsDialog.showModal();
	missionsDialog.scrollTop = 0;
}
element("open-missions").onclick = openMissions;
const bestiaryDialog = element("bestiary-dialog");
element("open-bestiary").onclick = () => {
	renderBestiary();
	bestiaryDialog.showModal();
	bestiaryDialog.scrollTop = 0;
};
const workerPanel = element("worker-panel");
function openCreatures() {
	if (!synced || element("open-creatures").hidden) return;
	workerPanel.showModal();
	workerPanel.scrollTop = 0;
	const list = element("creatures");
	const row =
		list.querySelector('[aria-pressed="true"]') ?? list.querySelector("button");
	row?.focus({ preventScroll: true });
	row?.scrollIntoView({ block: "nearest" });
}
element("open-creatures").onclick = openCreatures;
const evolutionDialog = element("evolution-dialog");
const affinityTip = element("affinity-tip");
let affinityAnchor;
function hideAffinity() {
	affinityTip.hidden = true;
	affinityAnchor = null;
}
function showAffinity(button, c, name) {
	affinityAnchor = button;
	const title = document.createElement("strong");
	title.textContent = name;
	affinityTip.replaceChildren(title, affinityBadges(c, true));
	affinityTip.hidden = false;
	const rect = button.getBoundingClientRect();
	const width = affinityTip.offsetWidth;
	const height = affinityTip.offsetHeight;
	const left = rect.right + 8 + width <= innerWidth - 8
		? rect.right + 8 : rect.left - width - 8;
	const top = left >= 8 ? rect.top :
		rect.bottom + height + 16 <= innerHeight ? rect.bottom + 8 : rect.top - height - 8;
	affinityTip.style.left = `${Math.max(8, left)}px`;
	affinityTip.style.top = `${Math.max(8, Math.min(top, innerHeight - height - 8))}px`;
}
function affinityButton(c, name) {
	const button = document.createElement("button");
	button.type = "button";
	button.className = "affinity-button";
	const materials = c.affinities ?? [];
	const effect = materials.length && canHaul(c)
		? `Bônus de ${state.genetics.affinityBonusPercent}% por lote.`
		: materials.length ? "Pode transmitir aos descendentes." : "";
	button.setAttribute("aria-label", `Afinidades de ${name}. ${affinitySummary(c)}. ${effect}`);
	for (const key of materials.slice(0, 2))
		button.append(badge("icons", key, 20) ?? resourceLabels[key][0]);
	if (materials.length > 2) button.append(`+${materials.length - 2}`);
	if (!materials.length) {
		button.classList.add("empty");
		button.textContent = "−";
	}
	button.onpointerenter = (event) => {
		if (event.pointerType === "mouse") showAffinity(button, c, name);
	};
	button.onpointerleave = (event) => {
		if (event.pointerType === "mouse" && affinityAnchor === button) hideAffinity();
	};
	button.onfocus = () => {
		if (button.matches(":focus-visible")) showAffinity(button, c, name);
	};
	button.onblur = () => {
		if (affinityAnchor === button) hideAffinity();
	};
	// updateRows can reuse a card and transfer its click handler.
	button.onclick = (event) => {
		if (affinityAnchor === event.currentTarget) hideAffinity();
		else showAffinity(event.currentTarget, c, name);
	};
	return button;
}
evolutionDialog.addEventListener("pointerdown", (event) => {
	if (!affinityAnchor?.contains(event.target)) hideAffinity();
});
evolutionDialog.addEventListener("cancel", (event) => {
	if (!affinityAnchor) return;
	event.preventDefault();
	hideAffinity();
});
evolutionDialog.addEventListener("scroll", hideAffinity);
evolutionDialog.addEventListener("close", hideAffinity);
window.addEventListener("resize", hideAffinity);
function openEvolution() {
	if (!synced || !state?.progression) return;
	renderEvolution(state.progression);
	evolutionDialog.showModal();
	evolutionDialog.scrollTop = 0;
}
function evolutionCard(c, index, stage) {
	const species = speciesData[c.species];
	const name = `${species.name} #${index + 1}`;
	const card = document.createElement("article");
	card.className = "evolution-card";
	card.dataset.row = c.id;
	const title = document.createElement("strong");
	title.textContent = name;
	const info = document.createElement("small");
	const role = document.createElement("span");
	role.textContent = c.role;
	info.append(species.rarity, role);
	const levels = document.createElement("span");
	levels.textContent = `N${c.level} → N${stage.target}`;
	const cost = document.createElement("div");
	cost.className = "evolution-cost";
	for (const [key, amount] of Object.entries(stage.cost)) {
		const [fallback, label] = resourceLabels[key];
		const item = document.createElement("span");
		item.title = label;
		item.setAttribute("aria-label", `${amount} ${label}`);
		item.append(badge("icons", key, 17) ?? fallback, String(amount));
		cost.append(item);
	}
	const button = document.createElement("button");
	button.className = "primary";
	button.textContent = "Evoluir";
	button.setAttribute("aria-label", `Evoluir ${name} para o nível ${stage.target}. Custo de ${price(stage.cost)}`);
	button.onclick = () => sendAction({ type: "evolve", creature: c.id, target: stage.target });
	const portrait = document.createElement("div");
	portrait.className = "evolution-portrait";
	portrait.append(affinityButton(c, name), badge("creatures", c.species, 56) ?? "🐞");
	card.append(portrait, title, info, levels, cost, button);
	return card;
}
function renderEvolution(view) {
	const cards = [];
	let reason = "Todas as criaturas já estão no nível máximo.";
	let nextStage;
	for (const [index, c] of state.creatures.entries()) {
		if (!view.evolutionRoles.includes(c.role)) continue;
		const stage = view.stages.find((s) => s.target === c.level + 1);
		if (!stage) continue;
		if (c.activity === "nesting") {
			reason = "Aguarde as criaturas saírem do ninho.";
			continue;
		}
		if (!nextStage || stage.target < nextStage.target) nextStage = stage;
		if (stage.available && Object.entries(stage.cost).every(([key, amount]) => state.resources[key] >= amount))
			cards.push(evolutionCard(c, index, stage));
	}
	if (nextStage && !cards.length) {
		if (state.level < nextStage.level) reason = `Evolua a colônia para N${nextStage.level} no centro.`;
		else if (!view.projects.find((project) => project.id === "logistics")?.done)
			reason = "Pesquise Logística no laboratório para liberar a evolução.";
		else if (!nextStage.available) reason = `Melhore o laboratório para N${nextStage.lab}.`;
		else reason = `Materiais insuficientes. Custo para N${nextStage.target} · ${price(nextStage.cost)}.`;
	}
	const hint = element("evolution-hint");
	const message = cards.length ? "Toque ou passe o cursor nos ícones à esquerda para ver as afinidades. O sinal − indica uma criatura sem afinidades." : reason;
	if (hint.textContent !== message) hint.textContent = message;
	updateRows(element("evolution-grid"), ...cards);
	if (affinityAnchor && !affinityAnchor.isConnected) hideAffinity();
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
	element("building-info").open = false;
	element("nest-parents").hidden = true;
	element("incubation").hidden = true;
	const links = element("building-links");
	links.replaceChildren();
	function link(title, action, keepOpen = false) {
		const button = document.createElement("button");
		button.textContent = title;
		button.onclick = () => {
			if (!keepOpen) buildingMenu.close();
			action();
		};
		links.append(button);
	}
	switch (b.type) {
		case "centro":
			link("Progresso da colônia", openMissions);
			break;
		case "casa":
			link("Ver criaturas", openCreatures);
			break;
		case "deposito":
			link("Organizar transporte", openCreatures);
			break;
		case "laboratorio":
			link("Pesquisar", openResearch);
			link("Evoluir criatura", openEvolution);
			break;
		case "ninho":
			link("Escolher pais e reproduzir", () => openParents(), true);
			break;
		case "incubadora":
			link("Incubar ovo", openIncubation, true);
			break;
		case "posto":
			link("Explorar", openExpedition);
			break;
		case "torre":
			link("Preparar defesa", openExpedition);
			break;
	}
	element("building-options").hidden = confirming;
	element("building-confirm").hidden = !confirming;
	buildingMenu.showModal();
	refreshBuildingMenu(b);
	buildingMenu.scrollTop = 0;
	if (confirming) element("building-cancel").focus();
}
function occupiedCabin(b) {
	return b.type === "cabana" && state.creatures.some((c) => sameTile(c.position, b));
}
function refreshBuildingMenu(b) {
	const choosingParents = !element("nest-parents").hidden && b?.type === "ninho";
	if (
		!b ||
		state.id !== menuTarget.owner ||
		!sameTile(menuTarget, b) ||
		menuTarget.type !== b.type ||
		(menuTarget.level !== b.level && !choosingParents)
	) {
		buildingMenu.close();
		return;
	}
	// A completed nest upgrade changes the preview, not the selected pair.
	menuTarget.level = b.level;
	const job = facilityJob(b),
		busy = !!job || occupiedCabin(b),
		fixed = b.type === "centro";
	element("building-level").textContent = `${buildingLevelLabel(b)} · (${b.x}, ${b.y})`;
	renderColonyUpgrade(fixed);
	const stock = element("building-stock");
	stock.hidden = b.type !== "deposito";
	if (!stock.hidden) stock.replaceChildren(depotStock(b));
	const info = {
		centro:
			"Reúna XP e materiais para evoluir a colônia. Ganhe XP evoluindo criaturas, melhorando construções ou resgatando missões. O centro é fixo e recebe as entregas.",
		casa: `Vagas usadas na colônia · ${populationUsed()}/${state.housing}. Inclui ovos e ninhos em uso.`,
		deposito: `Limite de ${b.localCapacity} por recurso. Disponível somente após a entrega no centro.`,
		laboratorio:
			"Permite pesquisar tecnologias e evoluir a criatura selecionada.",
		cabana: `Cabana ${occupiedCabin(b) ? "ocupada (1/1)" : "livre (0/1)"}. Recuperação de ${state.rest?.cabin} de energia a cada 10 s.`,
		posto: "Permite explorar com até três guerreiros. N2 amplia a mochila, N3 a visão, N4 traz uma poção e N5 acrescenta eventos.",
		torre:
			"Protege a colônia contra o enxame. A defesa usa a torre de maior nível.",
		ninho: b.type === "ninho" ? nestStatus(b) : "",
		incubadora: job
			? `Ovo ${job.rarity} em incubação até ${clockTime(job.readyAt)}.`
			: "Livre. A espécie determina a classe ao nascer.",
	};
	element("building-info").querySelector("p").textContent = info[b.type];
	const special = element("building-links").firstElementChild;
	if (b.type === "ninho" || b.type === "incubadora") {
		special.disabled = busy;
		if (special.disabled) special.textContent = info[b.type];
		else
			special.textContent =
				b.type === "ninho" ? "Escolher pais e reproduzir" : "Incubar ovo";
	}
	if (!element("incubation").hidden) {
		if (busy) closeFacilityOptions();
		else renderIncubation();
	} else if (!element("nest-parents").hidden) {
		if (busy) closeFacilityOptions();
		else {
			choosePair("parent");
			showChances(b);
		}
	}
	const upgrade = element("building-upgrade");
	upgrade.hidden = fixed || b.type === "incubadora" || b.type === "cabana";
	const short = Object.entries(b.upgrade ?? {})
		.filter(([k, v]) => v > state.resources[k])
		.map(([k, v]) => `${v - state.resources[k]} ${k}`);
	const locked = b.level >= state.level ? `Exige colônia N${b.level + 1}` : "";
	upgrade.disabled = !!b.upgradeEndsAt || busy || !b.upgrade || !!locked || short.length > 0;
	upgrade.querySelector("small").textContent = b.upgradeEndsAt
		? `Em melhoria até ${clockTime(b.upgradeEndsAt)}`
		: b.upgrade
		? [locked, durationText(b.upgradeSeconds), price(b.upgrade), short.length && `Faltam ${short.join(", ")}`].filter(Boolean).join(" · ")
		: "Nível máximo";
	const move = element("building-move"),
		remove = element("building-remove");
	move.hidden = remove.hidden = fixed;
	move.disabled = busy || !!b.upgradeEndsAt;
	remove.disabled = element("building-accept").disabled =
		busy || !!b.upgradeEndsAt || fixed || !!b.removalReason;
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
element("building-move").onclick = () => {
	buildingMenu.close();
	beginMove();
};
element("building-upgrade").onclick = () => {
	buildingMenu.close();
	sendAction({ type: "upgrade", ...selected });
};
element("building-close").onclick = () => buildingMenu.close();
element("building-info").ontoggle = positionBuildingMenu;
window.addEventListener("resize", positionBuildingMenu);
const creatureMenu = element("creature-menu");
const chatMenu = element("chat-menu");
let chatTarget;
chatMenu.querySelector(".map-close").onclick = () => chatMenu.close();
for (const dialog of [
	confirmation,
	chatMenu,
	friendsDialog,
	expeditionDialog,
	rankingDialog,
	fishAlbum,
	researchDialog,
	evolutionDialog,
	missionsDialog,
	buildDialog,
	guide,
	bestiaryDialog,
	workerPanel,
	buildingMenu,
	creatureMenu,
	element("fusion-dialog"),
	element("egg-inventory"),
	element("delete-egg-dialog"),
	element("egg-trades"),
])
	dialog.addEventListener("click", (e) => {
		// The parent picker can extend beyond the dialog. Dismissing it must
		// leave the pair open until the player uses Back, Close or Escape.
		if (dialog === buildingMenu && !element("nest-parents").hidden) return;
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
		return notice(dropError(c, tile));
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
	task.value = assignedTask(c);
	if (!creatureMenu.open) creatureMenu.showModal();
	refreshCreatureMenu();
	creatureMenu.scrollTop = 0;
	return true;
}
function statItem(icon, label, value, description, bonus = 0) {
	const item = document.createElement("span");
	item.className = "stat-item";
	const ns = "http://www.w3.org/2000/svg";
	const svg = document.createElementNS(ns, "svg");
	svg.setAttribute("aria-hidden", "true");
	const use = document.createElementNS(ns, "use");
	use.setAttribute("href", `#stat-${icon}`);
	svg.append(use);
	const text = document.createElement("span");
	text.textContent = `${label} ${bonus ? value - bonus : value}`;
	if (bonus) {
		const extra = document.createElement("span");
		extra.className = "stat-bonus";
		extra.textContent = ` + ${bonus}`;
		text.append(extra);
	}
	item.append(svg, text);
	if (description) {
		const note = document.createElement("small");
		note.textContent = description;
		text.append(note);
	}
	return item;
}
function affinitySummary(c) {
	return c.affinities?.map((key) => resourceLabels[key][1]).join(", ") || "Nenhuma";
}
function affinityBadges(c, detailed) {
	const line = document.createElement("span");
	line.className = "material-affinities";
	const title = document.createElement("strong");
	title.textContent = c.affinities?.length
		? canHaul(c) ? `Afinidades · +${state.genetics.affinityBonusPercent}%` : "Afinidades"
		: "Sem afinidades";
	line.append(title);
	for (const key of c.affinities ?? []) {
		const [fallback, label] = resourceLabels[key];
		const item = document.createElement("span");
		item.append(badge("icons", key, 20) ?? fallback, label);
		line.append(item);
	}
	if (detailed && c.affinities?.length) {
		const note = document.createElement("small");
		note.textContent = canHaul(c)
			? "Bônus por lote desses materiais, arredondado para cima."
			: "Pode transmitir essas afinidades aos descendentes.";
		line.append(note);
	}
	return line;
}
function attributes(c, stats, detailed = false, combatOnly = false) {
	const group = document.createElement("span");
	group.className = detailed ? "stat-grid" : "stat-line";
	const add = (icon, label, value, description) =>
		group.append(statItem(icon, label, value, detailed && description, c?.ivs?.[icon]));
	if (stats) {
		add("hp", "Vida", stats.hp, "Pontos de vida em combate");
		add("attack", "Ataque", stats.attack, "Dano base por golpe");
		add("armor", "Defesa", stats.armor, "Reduz o dano recebido");
	}
	if (!c || combatOnly) return group;
	if (c.speed) add("speed", "Velocidade", c.speed, c.speed === 1 ? "Casa por segundo" : "Casas por segundo");
	const energyBonus = (c.ivs?.energy ?? 0) + (c.geneticEnergy ?? 0);
	const balance = c.maxEnergy ? `Disponível ${c.energy}/${c.maxEnergy}` : "";
	group.append(statItem("energy", "Energia", c.maxEnergy ?? c.energy,
		detailed || c.energy !== c.maxEnergy ? balance : "", c.maxEnergy ? energyBonus : 0));
	if (detailed) {
		if (stats?.critical) add("attack", "Crítico", `${stats.critical}%`, "Dano dobrado após defesa");
		if (stats?.dodge) add("armor", "Esquiva", `${stats.dodge}%`, "Evita todo o golpe");
		if (canHaul(c)) add("time", "Carga base", c.baseLoad, c.worker ? "Por coleta" : "Por transporte");
		if (c.worker) {
			add("time", "Coleta", `${c.collectionSeconds.toLocaleString("pt-BR")} s`, "Por ciclo de coleta ou mineração");
			add("time", "Mineração", c.miningLoad, "Cristais por viagem");
			if (c.worker.saveEvery) add("time", "Economia", `1 em ${c.worker.saveEvery}`, "Gastos de energia poupados");
		}
		if (c.breeder) {
			const x = c.breeder;
			if (x.pollen) add("genes", "Fertilidade", `−${x.pollen}`, "Pólen por ovo");
			if (x.generation) add("time", "Geração", `−${x.generation}%`, "Tempo no ninho");
			if (x.mutation) add("genes", "Mutação", `+${x.mutation} p.p.`, "Por gene");
			if (x.inheritance) add("genes", "Herança", `+${x.inheritance} p.p.`, "Por atributo individual");
			if (x.rarity) add("genes", "Raridade", `+${x.rarity}%`, "Bônus relativo para ovos acima de comum");
		}
		add("time", "Tempo", c.taskReduction ? `−${c.taskReduction}%` : "0%", "Redução por raridade");
		const bonus = c.energyByGene;
		const genes = c.genes;
		const source = bonus && genes
			? `Elemento (${genes[0]}) +${bonus.affinity} · Forma (${genes[1]}) +${bonus.form} · Individual +${c.ivs?.energy ?? 0}`
			: "";
		group.append(statItem("genes", "Genética", energyBonus ? `+${energyBonus} de energia máxima` : "sem bônus", source));
	}
	if (detailed || c.affinities?.length) group.append(affinityBadges(c, detailed));
	return group;
}
function assignedTask(c) {
	if (c.transport) return "transporte";
	return c.mineOrder !== undefined ? "cristal" : (c.task ?? "");
}
function waitingForMine(c) {
	return c.mineOrder !== undefined && c.task !== "cristal";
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
		c.activity === "resting" && (cabinAt(c.position)
			? "Na cabana" : "Arraste até a cabana para recuperar energia mais rápido"),
		c.transport && "Transporte ao centro",
		c.task && resource(c.task),
		waitingForMine(c) && "Na fila da mina",
		c.cargo && `Carga de ${c.cargo.amount} · ${resource(c.cargo.resource)}`,
		busy && "Aguarde a conclusão do ninho.",
	]
		.filter(Boolean)
		.join(" · ");
	const stats = state.expedition?.roster[index];
	element("creature-attributes").replaceChildren(attributes(c, stats, true));
	const target = c.destination ?? c.gatherAt;
	element("creature-info").querySelector("p").textContent = [
		`Posição (${c.position.x}, ${c.position.y})`,
		target && `Destino (${target.x}, ${target.y})`,
		stats?.ability,
		c.cargo?.fromDepot
			? "Se o centro encher, a criatura pode devolver a carga ao depósito para transportar outro material."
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
			if (name !== "assign" && name !== "evolve") workerPanel.close();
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
		notice("Escolha a grama ou uma cabana para descansar. Esc cancela.");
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
	const nestForPair =
		selectedNest() ??
		state.buildings.find((b) => b.type === "ninho" && !facilityJob(b));
	const noPair =
		busy ||
		!state.creatures.some(
			(other) => other !== c && other.activity !== "nesting",
		);
	const pair = action(
		"pair",
		() => {
			openBuildingMenu(nestForPair, buildingScreen(nestForPair));
			openParents(id);
		},
		noPair || !nestForPair,
	);
	pair.hidden = !state.genetics;
	pair.textContent = nestForPair ? "Reproduzir no ninho" : "Sem ninho livre";
	action("fusion", () => openFusion(id), noPair).hidden = !state.genetics;
	const member = squad.has(id);
	const full = !member && squad.size >= 3;
	action("team", () => {
		if (member) squad.delete(id);
		else if (!full) squad.add(id);
		renderExpedition();
		openExpedition();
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
const creatureSort = element("creature-sort");
const creatureSortKey = "minimun.creatures.order";
try {
	const saved = localStorage.getItem(creatureSortKey);
	if ([...creatureSort.options].some((option) => option.value === saved))
		creatureSort.value = saved;
} catch {
	// The selector also works when browser storage is blocked.
}
creatureSort.onchange = () => {
	if (!state) return;
	renderCreatures();
	element("creatures").scrollTop = 0;
	try {
		localStorage.setItem(creatureSortKey, creatureSort.value);
	} catch {
		// Keep the selection for the current session.
	}
};

function orderedCreatures() {
	// Original indices identify both the displayed number and the combat stats.
	const entries = [...state.creatures.entries()];
	if (creatureSort.value === "role")
		entries.sort(([, a], [, b]) => a.role.localeCompare(b.role, "pt-BR"));
	else if (creatureSort.value === "rarity" && state.genetics) {
		const ranks = state.genetics.rules.eggRanks;
		const rank = (c) => ranks.indexOf(speciesData[c.species].rarity);
		entries.sort(([, a], [, b]) => rank(b) - rank(a));
	}
	return entries;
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
			`Minas de cristais · ${state.sources.filter(s => s.resource === "cristal").map(s => `(${s.x}, ${s.y})`).join(", ")} · Reserva da colônia ${mine.stock}/${config.capacity} cristais${regen} · Extração de até ${active?.miningLoad ?? config.load} por viagem${active?.collectionSeconds ? ` em ${(config.extractionCycles * active.collectionSeconds).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}s no N${active.level}, fora o trajeto` : ""}.`;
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
		...orderedCreatures().map(([i, c]) => {
			const row = existing.get(c.id) ?? document.createElement("button");
			row.dataset.row = c.id;
			row.className = "creature";

			row.setAttribute("aria-pressed", String(c.id === selectedCreatureId));
			const label = document.createElement("span"),
				info = document.createElement("small");
			const portrait = badge("creatures", c.species, 42);

			label.textContent = `${speciesData[c.species].name} #${i + 1} · ${speciesData[c.species].rarity} · N${c.level}`;
			info.textContent = `${c.role} · ${activities[c.activity]}${c.cargo ? ` · ${c.cargo.amount} ${c.cargo.resource}` : c.task ? ` · ${c.task}` : ""}`;
			if (waitingForMine(c)) info.append(" · Na fila da mina");
			if (workClocks.has(c.id)) {
				const timer = document.createElement("span");
				timer.dataset.work = c.id;
				timer.textContent = workText(c.id, performance.now());
				info.append(timer);
			}
			label.append(info, attributes(c, state.expedition?.roster[i]));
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
		info.textContent = `Depósito → centro · até ${active.transportAmount ?? rule.amount} unidades por viagem${active.transportLoad ? ` ou ${active.transportLoad} com afinidade` : ""} · ${active.loadingSeconds.toLocaleString("pt-BR")} s para carregar.`;
		task.value = assignedTask(active);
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

function selectedNest() {
	return (
		!moving &&
		selected &&
		state.buildings.find(
			(b) => b.type === "ninho" && sameTile(b, selected) && !facilityJob(b),
		)
	);
}
function openParents(preferred) {
	const nest = selectedNest();
	if (!buildingMenu.open || !nest) return;
	element("building-options").hidden = true;
	element("nest-parents").hidden = false;
	element("nest-parents").querySelector("details").open = false;
	choosePair("parent", preferred);
	showChances(nest);
	positionBuildingMenu();
	buildingMenu.scrollTop = 0;
	element(preferred ? "parent-b" : "parent-a").focus({ preventScroll: true });
}
function closeFacilityOptions() {
	element("nest-parents").hidden = true;
	element("incubation").hidden = true;
	element("building-options").hidden = false;
	const button = element("building-links").firstElementChild;
	(button.disabled ? element("building-close") : button).focus({
		preventScroll: true,
	});
	positionBuildingMenu();
}
element("nest-back").onclick = closeFacilityOptions;
element("incubator-back").onclick = closeFacilityOptions;
element("nest-parents").querySelector("details").ontoggle =
	positionBuildingMenu;
function choosePair(prefix, preferred) {
	const first = element(`${prefix}-a`);
	const second = element(`${prefix}-b`);
	const choices = state.creatures.flatMap((c, i) => {
		if (c.activity === "nesting") return [];
		const species = speciesData[c.species];
		const name = `${species?.name || c.species} #${i + 1}`;
		const role = `(${c.role})`;
		const affinity = c.affinities?.length ? affinitySummary(c) : "";
		const label = [name, species?.rarity, role, affinity].filter(Boolean).join(" - ");
		return [[c.id, label]];
	});
	tradeChoices(first, choices, "Sem criaturas livres");
	tradeChoices(second, choices, "Sem criaturas livres", 1);
	if (!preferred) return;
	first.value = preferred;
	const others = state.creatures.filter(
		(c) => c.id !== preferred && c.activity !== "nesting",
	);
	const mate =
		others.find((c) => c.role === state.genetics.rules.breeder) ?? others[0];
	if (mate) second.value = mate.id;
}
function openFusion(preferred) {
	element("fusion-confirm").checked = false;
	choosePair("fusion", preferred);
	showFusion();
	element("fusion-dialog").showModal();
}
function creatureSelection(id) {
	const select = element(id);
	const selected = state.creatures.find((c) => c.id === select.value);
	const picker = select.parentElement;
	if (picker.dataset.species !== selected?.species || !selected) {
		picker.querySelector(":scope > .sprite")?.remove();
		delete picker.dataset.species;
		const portrait = selected && badge("creatures", selected.species, 40);
		if (portrait) {
			picker.prepend(portrait);
			picker.dataset.species = selected.species;
		}
	}
	if (CSS.supports("appearance", "base-select")) {
		for (const option of select.options) {
			if (!option.value || option.firstElementChild) continue;
			const creature = state.creatures.find((c) => c.id === option.value);
			const icon = creature && badge("creatures", creature.species, 36);
			if (icon) option.prepend(icon);
		}
	}
	return selected;
}
function showRandomFusion(odds, rules, a, b) {
	const ranks = [a, b].map((c) => speciesData[c.species].rarity);
	const pair = ranks.join(" + ");
	if (odds.firstElementChild?.dataset.pair === pair) return;
	const score = ranks.reduce((sum, rank) => sum + rules.eggRanks.indexOf(rank), 0);
	const weights = rules.fusionWeights[score];
	const expanded = new Set(
		Array.from(odds.querySelectorAll("details[open]"), (group) => group.dataset.rarity),
	);
	const note = document.createElement("p");
	note.dataset.pair = pair;
	note.textContent = `${pair} · ${percent.format((weights.Rara + weights.Épica + weights.Lendária) / rules.scale)} de chance de rara ou superior.`;
	odds.replaceChildren(note);
	for (const rarity of rules.eggRanks) {
		const chance = weights[rarity] / rules.scale;
		if (!chance) continue;
		const pool = Object.entries(speciesData).filter(([, species]) => species.rarity === rarity);
		const group = document.createElement("details");
		group.dataset.rarity = rarity;
		group.open = expanded.has(rarity);
		const summary = document.createElement("summary");
		summary.textContent = `${rarity} · ${percent.format(chance)}`;
		group.append(summary);
		for (const [id, species] of pool) {
			group.append(chanceRow(
				badge("creatures", id, 40),
				species.name,
				chance / pool.length,
				rules.fixedRoles[id],
			));
		}
		odds.append(group);
	}
}
function fusionRisk(a, b, rules) {
	const remaining = state.creatures.filter((c) => c !== a && c !== b);
	const warnings = [];
	if (!remaining.length)
		warnings.push("Restará uma única criatura. Você precisará de outra para formar um par.");
	const score = [a, b].reduce((sum, c) => sum + rules.eggRanks.indexOf(speciesData[c.species].rarity), 0);
	const weights = rules.fusionWeights[score];
	for (const role of ["trabalhador", rules.breeder]) {
		if (!role || ![a, b].some((c) => c.role === role) || remaining.some((c) => c.role === role)) continue;
		let risk = 0;
		for (const rarity of rules.eggRanks) {
			if (!weights[rarity]) continue;
			const pool = Object.keys(speciesData).filter((id) => speciesData[id].rarity === rarity);
			const missing = pool.filter((id) => rules.fixedRoles[id] !== role).length;
			risk += weights[rarity] * missing / pool.length;
		}
		if (risk > 0) warnings.push(`Chance de ficar sem ${role} após a fusão: ${percent.format(risk / rules.scale)}.`);
	}
	return warnings.join(" ");
}
function showFusion() {
	choosePair("fusion");
	const a = creatureSelection("fusion-a");
	const b = creatureSelection("fusion-b");
	const { rules, fusionCost } = state.genetics;
	const valid = !!a && !!b && a !== b;
	const reason =
		!valid
			? "Selecione duas criaturas diferentes."
			: rules.requiredBuilding &&
					!state.buildings.some((row) => row.type === rules.requiredBuilding)
				? `A fusão exige ${buildingNames[rules.requiredBuilding] ?? rules.requiredBuilding}.`
				: a.cargo || b.cargo
					? "Aguarde a entrega das cargas antes de fundir."
					: "";
	const odds = element("fusion-odds");
	if (valid) showRandomFusion(odds, rules, a, b);
	else odds.replaceChildren();
	element("fusion-reason").textContent = reason;
	const confirm = element("fusion-confirm");
	const risk = valid ? fusionRisk(a, b, rules) : "";
	const pair = JSON.stringify([a?.id, b?.id, risk]);
	if (confirm.dataset.pair !== pair) confirm.checked = false;
	confirm.dataset.pair = pair;
	element("fusion-warning").hidden = !valid;
	element("fusion-inheritance").textContent = valid
		? `Cada afinidade de cada progenitor tem ${rules.fusionInheritance}% de chance de ser herdada.`
		: "";
	const identify = (c) => `${speciesData[c.species].name} #${state.creatures.indexOf(c) + 1}`;
	element("fusion-consent").textContent = valid
		? [risk, `Confirmo que ${identify(a)} e ${identify(b)} serão consumidos permanentemente para gerar uma única criatura.`].filter(Boolean).join("\n")
		: "";
	element("fuse").disabled = !!reason || !confirm.checked;
	element("fuse").textContent = `Fundir · ${price(fusionCost)}`;
}
const percent = new Intl.NumberFormat("pt-BR", {
	style: "percent",
	maximumFractionDigits: 4,
});
function chanceRow(icon, name, chance, detail) {
	const row = document.createElement("div");
	row.className = "chance-row";
	const label = document.createElement("span");
	label.className = "chance-name";
	label.textContent = name;
	const value = document.createElement("span");
	value.className = "chance-value";
	value.textContent = percent.format(chance);
	const caption = document.createElement("small");
	caption.textContent = detail;
	row.append(icon ?? "", label, value, caption);
	return row;
}
function renderEggOdds(a, b, rules, perks) {
	const tiers = [a, b].reduce(
		(total, c) => total + rules.eggRanks.indexOf(speciesData[c.species].rarity),
		0,
	);
	const weights = pairWeights(rules.eggWeights[tiers], perks);
	const rows = document.createDocumentFragment();
	for (const rarity of rules.eggRanks) {
		if (!weights[rarity]) continue;
		const minutes = (rules.incubationMs[rarity] ?? rules.incubationMs) / 60000;
		rows.append(
			chanceRow(
				badge("eggs", rarity, 32),
				rarity,
				weights[rarity] / rules.eggScale,
				`Incubação de ${minutes.toLocaleString("pt-BR")} min`,
			),
		);
	}
	if (weights.Comum) {
		const heading = document.createElement("h3");
		heading.textContent = "Se o ovo for comum";
		rows.append(heading);
		const common = (key) => speciesData[key].rarity === "Comum";
		const parents = [...new Set([a.species, b.species].filter(common))];
		const pool = parents.length
			? parents
			: Object.keys(speciesData).filter(common);
		const first = rules.firstSpecies / rules.scale;
		for (const key of pool) {
			const chance =
				parents.length === 2
					? key === a.species
						? first
						: 1 - first
					: 1 / pool.length;
			if (chance > 0)
				rows.append(
					chanceRow(
						badge("creatures", key, 32),
						speciesData[key].name,
						chance,
						rules.fixedRoles[key],
					),
				);
		}
	}
	if (rules.eggRanks.some((r) => r !== "Comum" && weights[r])) {
		const note = document.createElement("div");
		note.className = "chance-note";
		note.textContent =
			"Nos ovos de outras raridades, cada espécie da raridade sorteada tem a mesma chance.";
		rows.append(note);
	}
	const mutation = document.createElement("div");
	mutation.className = "chance-mutation";
	const value = document.createElement("b");
	value.textContent = percent.format(pairMutation(rules.mutation,rules.scale,perks) / rules.scale);
	mutation.append("Mutação de elemento ou forma por gene", value);
	rows.append(mutation);
	const inheritance = document.createElement("p");
	inheritance.className = "chance-note";
	inheritance.textContent = `Herança por atributo individual: ${Math.min(100,state.genetics.inheritancePercent+perks.inheritance)}%. Vale o maior bônus de cada atributo entre os pais.`;
	rows.append(inheritance);
	const heading = document.createElement("h3");
	heading.textContent = "Afinidades de material";
	rows.append(heading);
	for (const [i, parent] of [a, b].entries()) {
		const line = document.createElement("div");
		line.textContent = `Progenitor ${i + 1} · ${affinitySummary(parent)}`;
		rows.append(line);
	}
	const note = document.createElement("div");
	note.className = "chance-note";
	note.textContent = "Cada afinidade de cada progenitor é sorteada separadamente. Uma mutação pode adicionar um material novo.";
	rows.append(note);
	for (const rarity of rules.eggRanks) {
		const chance = state.genetics.affinityChances?.[rarity];
		if (!chance || !weights[rarity]) continue;
		const line = document.createElement("div");
		line.textContent = `${rarity} · Herança ${chance.inherit}% · Mutação ${chance.mutation}%`;
		rows.append(line);
	}
	element("odds").replaceChildren(rows);
}
function showChances(nest) {
	if (!nest) return;
	const a = creatureSelection("parent-a");
	const b = creatureSelection("parent-b");
	const { rules } = state.genetics;
	if (!a || !b) {
		element("breed").disabled = true;
		element("generation").textContent = "";
		element("odds").textContent = "São necessários dois indivíduos.";
		return;
	}
	const distinct = a.id !== b.id;
	const free = populationUsed() < state.housing;
	const busy = [a, b].some((c) => c.activity === "nesting");
	const canBreed =
		!busy &&
		distinct &&
		(!rules.breeder || [a.role, b.role].includes(rules.breeder));
	const perks = pairBonus(a.breeder, b.breeder);
	if (canBreed) renderEggOdds(a, b, rules, perks);
	else
		element("odds").textContent = !distinct
			? "Selecione dois indivíduos diferentes."
			: "Escolha ao menos um reprodutor disponível.";
	element("breed").disabled = !canBreed || !free;
	let hint = !free
		? "Sem vagas. Construa ou melhore uma casa."
		: !distinct
			? "Escolha duas criaturas diferentes."
			: "Escolha ao menos um reprodutor.";
	if (free && canBreed) {
		const seconds = [a, b].map(
			(c) => rules.generationSeconds[speciesData[c.species].rarity],
		);
		const discount = rules.nestDiscountPercent[nest.level - 1];
		hint = `Geração em ${Math.ceil(pairTime(seconds[0], seconds[1], discount, perks) / 1000)} s · Desconto do ninho ${discount}% · Reprodutor ${perks.generation}%. O reprodutor fica no ninho até o fim.`;
	}
	element("generation").textContent = hint;
	element("breed").textContent = `Gerar ovo · ${price(pairCost(rules.eggCost, perks))}`;
}
let selectedEggId = null;
const inventory = element("egg-inventory");
const deleteDialog = element("delete-egg-dialog");
const consent = element("delete-egg-consent");
const confirmDelete = element("confirm-delete-egg");
let pendingDeletion = null;
function canDeleteEgg(egg) {
	return egg?.readyAt === null && !egg.incubator &&
		!state.exchange.listings.some((offer) => offer.egg === egg.id);
}
element("delete-egg").onclick = () => {
	const index = state.eggs.findIndex((egg) => egg.id === selectedEggId);
	const egg = state.eggs[index];
	if (!inventory.open || !canDeleteEgg(egg)) return;
	pendingDeletion = { id: egg.id, index };
	consent.checked = false;
	confirmDelete.disabled = true;
	element("delete-egg-preview").replaceChildren(
		badge("eggs", egg.rarity, 46) ?? "🥚",
		`Ovo #${index + 1} · ${egg.rarity}`,
	);
	deleteDialog.showModal();
};
consent.onchange = () => { confirmDelete.disabled = !consent.checked; };
element("keep-egg").onclick = () => deleteDialog.close();
confirmDelete.onclick = () => {
	if (!deleteDialog.open || !consent.checked || !pendingDeletion) return;
	const { id, index } = pendingDeletion;
	deleteDialog.close();
	if (inventory.open && state.eggs[index]?.id === id && canDeleteEgg(state.eggs[index]))
		sendAction({ type: "deleteEgg", egg: id, confirmed: true });
};
element("open-eggs").onclick = () => {
	inventory.showModal();
	renderEggs();
	element("egg-slots")
		.querySelector('[aria-pressed="true"]')
		?.scrollIntoView({ block: "nearest" });
};
element("egg-slots").onclick = (event) => {
	const slot = event.target.closest(".egg-slot");
	if (!slot) return;
	selectedEggId = slot.dataset.row;
	renderEggs();
};
function eggSlot(egg, i, selected, status) {
	const slot = document.createElement("button");
	slot.type = "button";
	slot.className = "egg-slot";
	slot.dataset.row = egg.id;
	slot.setAttribute("aria-pressed", String(selected));
	const number = document.createElement("small");
	number.className = "slot-number";
	number.textContent = `#${i + 1}`;

	slot.append(number, badge("eggs", egg.rarity, 46) ?? "🥚", egg.rarity);
	if (status) {
		const label = document.createElement("small");
		label.textContent = status;
		slot.append(label);
	}
	return slot;
}
function renderEggs() {
	const count = state.eggs.length;
	const counter = element("egg-count");
	counter.hidden = !count;
	counter.textContent = String(count);
	element("open-eggs").setAttribute(
		"aria-label",
		`Inventário de ovos, ${count} ${count === 1 ? "ovo" : "ovos"}`,
	);
	if (!inventory.open) return;
	const listed = new Set(state.exchange.listings.map((offer) => offer.egg));
	const selected = state.eggs.findIndex((egg) => egg.id === selectedEggId);
	const index = Math.max(0, selected);
	const current = state.eggs[index];
	selectedEggId = current?.id ?? null;
	element("delete-egg").hidden = !canDeleteEgg(current);
	if (deleteDialog.open && (pendingDeletion?.id !== selectedEggId ||
		pendingDeletion.index !== index || !canDeleteEgg(current))) deleteDialog.close();
	const status = (egg) =>
		egg.readyAt !== null
			? "Incubando"
			: listed.has(egg.id)
				? "Anunciado"
				: "Guardado";
	const stored = state.eggs.filter(
		(egg) => egg.readyAt === null && !listed.has(egg.id),
	).length;
	element("egg-summary").textContent =
		`${count} ${count === 1 ? "ovo" : "ovos"} · ${stored} para incubar`;
	updateRows(
		element("egg-slots"),
		...state.eggs.map((egg, i) =>
			eggSlot(egg, i, egg === current, status(egg)),
		),
	);
	const detail = element("egg-detail");
	const title = document.createElement("strong");
	title.textContent = current
		? `Ovo ${index + 1} · ${current.rarity}`
		: "Mochila vazia";
	let hint = state.nests.length
		? "Os ovos aparecerão aqui quando a geração terminar."
		: "Gere um ovo no ninho ou compre um no mercado.";
	if (current) {
		if (current.readyAt !== null) {
			hint = `Em incubação até ${clockTime(current.readyAt)}. Troca bloqueada.`;
		} else if (listed.has(current.id)) {
			hint = "Anunciado. Retire o anúncio para incubar ou excluir o ovo.";
		} else {
			const minutes = state.genetics.rules.incubationMs[current.rarity] / 60000;
			hint = `Incubação de ${minutes.toLocaleString("pt-BR")} min. Selecione uma incubadora no mapa.`;
		}
	}
	if (detail.textContent !== title.textContent + hint)
		detail.replaceChildren(title, hint);
	const nests = element("egg-nests");
	nests.hidden = !state.nests.length;
	const heading = document.createElement("strong");
	heading.textContent = "Em geração";
	nests.replaceChildren(
		heading,
		...state.nests.map((n) => {
			const line = document.createElement("div");
			line.textContent = `Ninho (${n.x}, ${n.y}) · Ovo pronto às ${clockTime(n.finishesAt)}`;
			return line;
		}),
	);
	element("egg-housing").hidden = populationUsed() < state.housing;
}
for (const id of ["parent-a", "parent-b"])
	element(id).onchange = () => showChances(selectedNest());
for (const id of ["fusion-a", "fusion-b"]) element(id).onchange = showFusion;
element("breed").onclick = () => {
	const nest = selectedNest();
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
	const discovered = new Set(state.discoveries);
	const catalog = Object.entries(speciesData);
	element("discovery-count").textContent = `${discovered.size}/${catalog.length}`;
	updateRows(
		element("bestiary"),
		...catalog.map(([id, species]) => {
			const card = document.createElement("article");
			card.dataset.row = id;
			card.dataset.rarity = species.rarity;
			const known = discovered.has(id);
			card.classList.toggle("unseen", !known);
			const name = document.createElement("strong");
			name.textContent = species.name;
			const role = document.createElement("span");
			role.textContent = state.genetics.rules.fixedRoles[id];
			const rank = document.createElement("b");
			rank.textContent = species.rarity;
			card.setAttribute("aria-label", `${species.name}, ${role.textContent}, ${species.rarity}, ${known ? "descoberta" : "a descobrir"}`);
			card.append(badge("creatures", id, 96) ?? "", name, role, rank);
			return card;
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
function missionOrder(goal) {
	return goal.claimed ? 2 : goal.completed ? 1 : 0;
}
function renderProgression() {
	const view = state.progression;
	renderGuide(view);
	element("open-research").hidden = !view;
	element("open-missions").hidden = !view;
	if (!view) {
		researchDialog.close();
		evolutionDialog.close();
		missionsDialog.close();
	}
	const bar = element("level-progress");
	const offer = view?.colonyUpgrade;
	const ready = offer && !offer.endsAt && state.xp >= view.requiredXp &&
		Object.entries(offer.cost).every(([key, amount]) => state.resources[key] >= amount);
	element("level").classList.toggle("ready", !!ready);
	element("level").textContent = offer?.endsAt ? `Nível ${state.level} · Em evolução` : ready ? `Nível ${state.level} · Evoluir` : `Nível ${state.level}`;
	element("level-xp").textContent = view ? `${state.xp} / ${view.requiredXp} XP` : `${state.xp} XP`;
	bar.hidden = !view;
	if (!view) return;
	if (evolutionDialog.open) renderEvolution(view);
	bar.max = view.requiredXp;
	bar.value = state.xp;
	bar.setAttribute("aria-valuetext", `${state.xp} de ${view.requiredXp} XP no nível ${state.level}`);
	element("unlocks").textContent = view.unlocks
		.map((u) => `${u.active ? "✓" : `Nível ${u.level}`} ${u.title}`)
		.join(" · ");
	const requirements = (r) =>
		`Colônia N${r.level} · Laboratório N${r.lab} · ${price(r.cost)}`;
	const cards = [];
	const completed = [];
	for (const r of view.projects) {
		const card = progressCard(
			r.id,
			r.title,
			r.description + (r.done ? "" : ` · ${requirements(r)}`),
			r.done ? "Concluída" : "Pesquisar",
			r.available && !r.done,
			() => sendAction({ type: "research", project: r.id }),
		);
		(r.done ? completed : cards).push(card);
	}
	const i = state.creatures.findIndex((c) => c.id === selectedCreatureId);
	const c = state.creatures[i];
	if (c && (view.evolutionRoles ?? ["trabalhador"]).includes(c.role)) {
		const r = view.stages.find((s) => s.target === c.level + 1);
		const evolution = progressCard(
			c.id,
			`${speciesData[c.species].name} #${i + 1} · N${c.level}`,
			r ? `Logística · ${requirements(r)}` : "Nível máximo",
			"Evoluir",
			r?.available && c.activity !== "nesting",
			() => sendAction({ type: "evolve", creature: c.id, target: r.target }),
		);
		(r ? cards : completed).push(evolution);
	}
	const recipe = view.refining;
	cards.push(
		progressCard(
			"refine",
			`Refino · +${recipe.amount} ${recipe.amount === 1 ? "cristal" : "cristais"}`,
			price(recipe.cost),
			recipe.space ? "Refinar" : "Estoque cheio",
			recipe.space,
			() => sendAction({ type: "refine" }),
		),
	);
	const event = view.fair;
	(event.claimed ? completed : cards).push(
		progressCard(
			"fair",
			event.title,
			`${price(event.cost)} por 1 cristal e ${event.xp} XP · Renova às 00h UTC`,
			event.claimed ? "Troca feita" : event.space ? "Trocar" : "Estoque cheio",
			!event.claimed && event.space,
			() => sendAction({ type: "trade", day: event.day }),
		),
	);
	updateRows(element("projects"), ...cards, ...completed);
	const missions = [view.daily, view.weekly, ...view.objectives].filter(Boolean).sort(
		(a, b) => missionOrder(a) - missionOrder(b),
	);
	updateRows(
		element("goals"),
		...missions.map((g) => {
			const pendingRefine = g === view.daily && !g.completed;
			return progressCard(
				g.id,
				g.title,
				g === view.daily
					? [
						`Refine ${g.crystals} cristais em Pesquisa e evolução.`,
						`Cristais refinados: ${g.refined}/${g.crystals} · +${g.seals} selo`,
						"Renova às 00h (Brasília). Não conta para a Patrulha.",
					].join("\n")
					: g === view.weekly
					? [
						`Vença ${g.encounters} encontros diferentes por dia em ${g.days} dias da semana. Treinos contam.`,
						`Dias concluídos: ${g.daysDone}/${g.days}${g.completed ? "" : ` · Hoje: ${Math.min(g.today.length, g.encounters)}/${g.encounters}`}`,
						`+${g.seals} selos · +${g.xp} XP`,
						"Renova segunda às 00h (Brasília).",
					].join("\n")
					: `+${g.xp} XP`,
				pendingRefine ? "Ver refino" : g.claimed ? "Recebido" : g.completed ? "Receber" : "Em andamento",
				pendingRefine || (g.completed && !g.claimed),
				() => {
					if (!pendingRefine) return sendAction({ type: "claim", goal: g.id });
					missionsDialog.close();
					openResearch();
					const row = element("projects").querySelector('[data-row="refine"]');
					row.scrollIntoView({ block: "center" });
					row.querySelector("button").focus({ preventScroll: true });
				},
			);
		}),
	);
}

let squadOwner = null;
let squad = new Set();
function renderExpedition() {
	const view = state.expedition;
	element("open-expedition").hidden = !view;
	if (!view) {
		expeditionDialog.close();
		return;
	}
	if (squadOwner !== state.id) {
		squadOwner = state.id;
		squad = new Set(view.roster.slice(0, 3).map((c) => c.id));
	}
	for (const id of squad)
		if (!state.creatures.some((c) => c.id === id && c.activity !== "nesting")) squad.delete(id);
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
			const species = state.creatures[i].species;
			const info = document.createElement("span");
			const name = document.createElement("strong");
			name.textContent = `${speciesData[species].name} #${i + 1}`;
			const detail = attributes(state.creatures[i], c, false, true);
			const ability = document.createElement("small");
			ability.textContent = c.ability;
			info.append(name, detail, ability);
			label.append(check, badge("creatures", species, 44) ?? "", info);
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
				`${r.enemy} · Vida ${r.hp} · Ataque ${r.attack} · Defesa ${r.armor}${r.defense ? ` · Proteção da torre +${r.cover}` : ""} · ${r.cleared ? (state.progression?.weekly?.today.includes(r.id) ? "Vitória hoje" : "Treino") : `${r.loot} · ${r.xp} XP · ${state.eggMarket?.firstWins[r.id] ?? 0} selos`}`,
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
let saleEggId = null;
element("trade-egg").onclick = (event) => {
	const slot = event.target.closest(".egg-slot");
	if (!slot) return;
	saleEggId = slot.dataset.row;
	renderTrades();
};
const marketDate = new Intl.DateTimeFormat("pt-BR", {
	day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit",
});
function listingDeadline(expiresAt) {
	const time = document.createElement("time");
	const date = new Date(expiresAt);
	time.dateTime = date.toISOString();
	time.textContent = `Até ${marketDate.format(date)}`;
	return time;
}
function offerCard(listing, seals) {
	const card = document.createElement("article");
	card.dataset.row = listing.id;
	const header = document.createElement("header");
	const title = document.createElement("strong");
	title.textContent = listing.rarity;
	header.append(badge("eggs", listing.rarity, 44) ?? "🥚", title);
	const amounts = document.createElement("dl");
	for (const [name, value] of [
		["Preço", listing.price],
		["Taxa", listing.fee],
		["Líquido", listing.price - listing.fee],
	]) {
		const label = document.createElement("dt");
		const amount = document.createElement("dd");
		label.textContent = name;
		amount.textContent = seals(value);
		amounts.append(label, amount);
	}
	const close = document.createElement("button");
	close.className = "primary full cancel-action";
	close.textContent = "Retirar anúncio";
	close.onclick = () => eggTrade({ kind: "cancel", listing: listing.id });
	card.append(header, listingDeadline(listing.expiresAt), amounts, close);
	return card;
}
const marketDialog = element("egg-trades");
const marketButton = element("open-market");
marketButton.onclick = () => {
	element("market-status").textContent = "";
	marketDialog.showModal();
	renderTrades();
};
function renderTrades() {
	const book = state?.exchange;
	marketButton.hidden =
		!state?.eggMarket ||
		!book?.listings ||
		!world.players.some((p) => typeof p.allowed === "boolean");
	if (marketButton.hidden) {
		marketDialog.close();
		return;
	}
	if (!marketDialog.open) return;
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
			owner.append(listingDeadline(item.expiresAt));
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
				confirmAction("Comprar ovo", `Raridade · ${item.rarity}\nPreço · ${seals(item.price)}`,
					"O ovo será guardado na mochila.", "Comprar", () =>
					eggTrade({
						kind: "buy",
						seller: item.seller,
						listing: item.listing,
						price: item.price,
					}));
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
	const available = availableEggs();
	const priceInput = element("egg-price"),
		send = element("trade-send");
	if (!available.some((egg) => egg.id === saleEggId))
		saleEggId = available[0]?.id ?? null;
	element("sale-empty").hidden = available.length > 0;
	updateRows(
		element("trade-egg"),
		...available.map((egg) =>
			eggSlot(egg, state.eggs.indexOf(egg), egg.id === saleEggId),
		),
	);
	priceInput.max = config.maxPrice;
	const duration = element("egg-duration");
	if (duration.options.length !== config.terms.length) {
		duration.replaceChildren(...config.terms.map(({ hours, feePercent }) =>
			new Option(`${hours} h · ${feePercent}% de taxa`, String(hours)),
		));
	}
	function preview() {
		const price = priceInput.valueAsNumber;
		const { hours, feePercent } = config.terms[duration.selectedIndex];
		const fee = Math.ceil((price * feePercent) / 100);
		const problem =
			!Number.isSafeInteger(price) || price <= fee || price > config.maxPrice
				? "Escolha um preço inteiro que deixe pelo menos 1 selo após a taxa."
				: book.listings.length >= config.maxListings
					? "Limite de anúncios atingido."
					: "";
		element("sale-preview").textContent =
			problem ||
			`Taxa de ${feePercent}% · −${seals(fee)}\nVocê recebe ${seals(price - fee)} quando vender.`;
		send.disabled = !!problem || !saleEggId;
		send.onclick = () => eggTrade({ kind: "list", egg: saleEggId, price, hours, fee });
	}
	duration.onchange = preview;
	priceInput.oninput = preview;
	preview();
	element("own-listings").hidden = !book.listings.length;
	updateRows(
		element("trade-offers"),
		...book.listings.map((listing) => offerCard(listing, seals)),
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

function clockTime(t) {
	return new Date(t).toLocaleTimeString("pt-BR");
}
function facilityJob(b) {
	return (
		state.nests.find((n) => sameTile(n, b)) ??
		state.eggs.find((e) => sameTile(e.incubator, b))
	);
}
function nestStatus(building) {
	const job = facilityJob(building);
	if (job)
		return `Reprodutor no ninho. Ovo pronto às ${clockTime(job.finishesAt)}.`;
	const pct = state.genetics.rules.nestDiscountPercent;
	const { level } = building;
	return (
		`Livre · Redução de ${pct[level - 1]}% no tempo de geração.` +
		(level < pct.length ? ` Próximo nível: ${pct[level]}%.` : "")
	);
}
function availableEggs() {
	const listed = new Set(state.exchange.listings.map((offer) => offer.egg));
	return state.eggs.filter(
		(egg) => egg.readyAt === null && !listed.has(egg.id),
	);
}
let incubationEggId = null;
function openIncubation() {
	element("building-options").hidden = true;
	element("incubation").hidden = false;
	incubationEggId = availableEggs()[0]?.id ?? null;
	renderIncubation();
	positionBuildingMenu();
	buildingMenu.scrollTop = 0;
	const list = element("stored-egg");
	list.scrollTop = 0;
	(list.querySelector("button") ?? element("incubator-back")).focus({
		preventScroll: true,
	});
}
function renderIncubation() {
	const eggs = availableEggs();
	if (!eggs.some((egg) => egg.id === incubationEggId)) incubationEggId = null;
	const times = state.genetics.rules.incubationMs;
	updateRows(
		element("stored-egg"),
		...eggs.map((egg) =>
			eggSlot(
				egg,
				state.eggs.indexOf(egg),
				egg.id === incubationEggId,
				`${(times[egg.rarity] / 60000).toLocaleString("pt-BR")} min`,
			),
		),
	);
	element("incubation-label").textContent = eggs.length
		? "Escolha um ovo guardado"
		: "Nenhum ovo disponível";
	element("incubation-hint").textContent = eggs.length
		? "A incubação impede a venda do ovo."
		: "Gere um ovo no ninho, compre no mercado ou retire um anúncio.";
	element("incubate").disabled = !incubationEggId;
}
element("stored-egg").onclick = (event) => {
	const slot = event.target.closest(".egg-slot");
	if (!slot) return;
	incubationEggId = slot.dataset.row;
	renderIncubation();
};
element("incubate").onclick = () => {
	const incubator = state.buildings.find(
		(b) => b.type === "incubadora" && sameTile(b, menuTarget),
	);
	if (
		!buildingMenu.open ||
		!incubator ||
		facilityJob(incubator) ||
		!availableEggs().some((egg) => egg.id === incubationEggId)
	)
		return;
	sendAction({
		type: "incubate",
		egg: incubationEggId,
		x: incubator.x,
		y: incubator.y,
	});
};

function socialButton(text, action) {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = text;
	button.onclick = action;
	return button;
}
function visitControls(row, player, friend) {
	const access = friend ?? player;
	const target = friend?.peer ?? player.id;
	if (access.canVisit || friend) {
		const button = socialButton("Visitar", () => visit(target));
		button.disabled = !access.canVisit;
		button.className = "visit-friend";
		row.append(button);
	}
	const allow = socialButton(access.allowed ? "Revogar visita" : "Permitir visita", () => {
		if (friend) social({ kind: "friendVisit", target, link: friend.id, allow: !access.allowed });
		else permission(target, !access.allowed);
	});
	allow.title = access.allowed ? "Encerrar o acesso à sua colônia" : friend
		? "Permitir visitas à sua colônia mesmo offline, até você revogar"
		: "Permitir visita temporária enquanto ambos estiverem online";
	row.append(allow);
	if (friend) {
		const hint = document.createElement("small");
		hint.className = "visit-hint";
		hint.textContent = !access.canVisit
			? `Para visitar, peça a ${friend.name} que escolha “Permitir visita” em Amigos.`
			: player ? "Visita autorizada." : "Visita autorizada · último mapa salvo.";
		row.append(hint);
	}
}
function friendshipStatus(link, peer) {
	if (link?.status === "incoming") return "Pedido recebido";
	if (link?.status === "outgoing") return "Pedido enviado";
	const presence = peer ? `Online · Nível ${peer.level}` : "Offline";
	return link ? `Amigos · ${presence}` : presence;
}
function friendshipControls(row, link) {
	function respond(kind, label) {
		const button = socialButton(label, () => {
			const submit = () => social({ kind, link: link.id, target: link.peer });
			if (kind === "remove")
				confirmAction("Remover amizade", `Remover ${link.name} dos amigos?`,
					"As visitas entre vocês também serão encerradas.", "Remover", submit);
			else submit();
		});
		if (kind === "remove") button.className = "remove-friend";
		row.append(button);
	}
	if (link.status === "incoming") {
		respond("accept", "Aceitar");
		respond("decline", "Recusar");
	} else if (link.status === "outgoing") respond("cancel", "Cancelar pedido");
	else respond("remove", "Remover amizade");
}
function openChatMenu(line, trigger) {
	if (!synced || line.author === state.id) return;
	const rect = trigger.getBoundingClientRect();
	chatTarget = { line, x: rect.left, y: rect.top };
	element("chat-name").textContent = line.name;
	element("chat-feedback").textContent = "";
	chatMenu.showModal();
	renderSocial();
}
function refreshChatMenu(links, online, blocked) {
	const { line } = chatTarget;
	const peer = online.get(line.author);
	const link = links.find((l) => l.peer === line.author);
	if (blocked.some((b) => b.peer === line.author)) return chatMenu.close();
	element("chat-peer-status").textContent = friendshipStatus(link, peer);
	const row = document.createElement("div");
	row.dataset.row = line.id;
	if (link) {
		if (link.status !== "friend") friendshipControls(row, link);
	} else if (peer) {
		const invite = socialButton("Enviar pedido de amizade", () =>
			social({ kind: "invite", target: line.author }),
		);
		invite.className = "friend-request";
		row.append(invite);
	}
	if (link?.status === "friend") visitControls(row, peer, link);
	else if (peer) visitControls(row, peer);
	moderation(row, line.author, line.name, line);
	updateRows(element("chat-actions"), row);
	positionMenu(chatMenu, chatTarget);
}
function renderSocial() {
	friendsButton.hidden =
		!state?.social ||
		!world.players.some((p) => typeof p.allowed === "boolean");
	element("open-ranking").hidden = friendsButton.hidden;
	element("chat-room").hidden = friendsButton.hidden;
	if (friendsButton.hidden) {
		friendsDialog.close();
		chatMenu.close();
		rankingDialog.close();
		return;
	}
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
	element("invites-title").hidden = !invitations.length;
	element("friends-empty").hidden = !!friends.length;
	const incoming = invitations.filter((l) => l.status === "incoming").length;
	element("friend-badge").hidden = !incoming;
	element("friend-badge").textContent = String(incoming);
	friendsButton.setAttribute("aria-label", incoming ? `Amigos · Pedidos recebidos: ${incoming}` : "Amigos");
	const online = new Map(world.players.map((p) => [p.id, p]));
	if (chatMenu.open) refreshChatMenu(links, online, blocked);
	// Keep revocation accessible after the original chat line leaves the log.
	updateRows(element("visit-links"), ...world.players
		.filter((p) => (p.allowed || p.canVisit) && !friends.some((f) => f.peer === p.id))
		.map((p) => {
			const row = document.createElement("div");
			row.className = "player";
			row.dataset.row = p.id;
			row.append(p.name);
			visitControls(row, p);
			return row;
		}));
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
		status.textContent = friendshipStatus(link, peer);
		if (link.status === "friend") visitControls(row, peer, link);
		friendshipControls(row, link);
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
			confirmAction("Bloquear jogador", `Bloquear ${name}?`,
				"Isso encerra a amizade, os convites e as visitas entre vocês.",
				"Bloquear", () => social({ kind: "block", target }));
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
function setupChatOpacity() {
	const slider = element("chat-opacity");
	const key = "minimun.chat.opacity";
	const apply = () => {
		const value = `${slider.value}%`;
		element("chat-room").style.setProperty("--chat-opacity", value);
		slider.setAttribute("aria-valuetext", value);
		slider.title = value;
	};
	try {
		slider.value = localStorage.getItem(key) ?? slider.defaultValue;
	} catch {
		// The slider still works when storage is disabled.
	}
	apply();
	slider.oninput = apply;
	slider.onchange = () => {
		try {
			localStorage.setItem(key, slider.value);
		} catch {
			// Keep the current setting for this page.
		}
	};
}
function setupChatPanel() {
	const mobile = matchMedia("(max-width: 590px), (pointer: coarse), (max-width: 960px) and (max-height: 540px)");
	const room = element("chat-room");
	const toggle = element("chat-toggle");
	const lines = element("chat-lines");
	const preference = "minimun.chat.desktopMinimized";
	let mobileMinimized = true;
	let desktopMinimized = false;
	try {
		desktopMinimized = localStorage.getItem(preference) === "true";
	} catch {
		// Keep the default when storage is disabled.
	}
	toggle.hidden = false;
	function update() {
		const compact = mobile.matches ? mobileMinimized : desktopMinimized;
		toggle.setAttribute("aria-expanded", String(!compact));
		toggle.title = compact ? "Abrir chat geral" : "Minimizar chat geral";
		toggle.setAttribute("aria-label", compact && toggle.classList.contains("unread")
			? "Abrir chat geral com novas mensagens" : toggle.title);
		room.classList.toggle("minimized", compact);
		if (!compact) {
			toggle.classList.remove("unread");
			lines.scrollTop = lines.scrollHeight;
		}
	}
	toggle.onclick = () => {
		if (mobile.matches) mobileMinimized = !mobileMinimized;
		else {
			desktopMinimized = !desktopMinimized;
			try {
				localStorage.setItem(preference, String(desktopMinimized));
			} catch {
				// Keep the current setting for this page.
			}
		}
		update();
	};
	mobile.addEventListener("change", update);
	update();
	return () => {
		mobileMinimized = true;
		toggle.classList.remove("unread");
		update();
	};
}
const resetChatPanel = setupChatPanel();
setupChatOpacity();
element("chat-form").onsubmit = (e) => {
	e.preventDefault();
	const text = element("chat-text").value.trim();
	if (text) chat(text);
};
function renderRanking(items) {
	if (!rankingDialog.open) return;
	element("ranking-status").textContent = items.length ? "" : "Nenhuma colônia classificada.";
	element("leaders").replaceChildren(...items.map((p, i) => {
		const row = document.createElement("li");
		const rank = document.createElement("span");
		rank.className = "rank";
		rank.textContent = String(i + 1);
		const name = document.createElement("strong");
		const current = p.name === state.name;
		row.classList.toggle("current", current);
		name.textContent = current ? `${p.name} (você)` : p.name;
		const level = document.createElement("span");
		level.textContent = `Nível ${p.level}`;
		const xp = document.createElement("span");
		xp.className = "rank-xp";
		xp.textContent = `${p.xp} XP`;
		row.append(rank, name, level, xp);
		return row;
	}));
}
function refreshRanking() {
	element("ranking-status").textContent = "Atualizando ranking…";
	ranking();
}
element("open-ranking").onclick = () => {
	element("leaders").replaceChildren();
	rankingDialog.showModal();
	rankingDialog.scrollTop = 0;
	refreshRanking();
};
element("reload-ranking").onclick = refreshRanking;

function setupSound() {
	const panel = element("sound-panel");
	document.addEventListener("click", (event) => {
		if (panel.open && !panel.contains(event.target)) panel.open = false;
	});
	panel.addEventListener("keydown", (event) => {
		if (event.key !== "Escape" || !panel.open) return;
		panel.open = false;
		panel.querySelector("summary").focus({ preventScroll: true });
	});
	const enabled = element("sound-enabled");
	const effectsVolume = element("sound-volume");
	const musicVolume = element("music-volume");
	const toggle = element("music-toggle");
	const status = element("sound-status");
	const loginToggle = element("login-music");
	let musicEnabled = true;
	const music = new Audio();
	music.loop = true;
	const key = "minimun.sound.v1";
	function save() {
		try {
			localStorage.setItem(
				key,
				JSON.stringify({
					enabled: enabled.checked,
					effects: effectsVolume.valueAsNumber,
					music: musicVolume.valueAsNumber,
					musicEnabled,
				}),
			);
		} catch {
			// Storage can be disabled. The controls still work for this session.
		}
	}
	try {
		const saved = JSON.parse(
			localStorage.getItem(key) ?? localStorage.getItem("habitarium.sound.v1"),
		);
		if (saved) {
			enabled.checked = saved.enabled === true;
			musicEnabled = saved.musicEnabled !== false;
			if (Number.isFinite(saved.effects))
				effectsVolume.valueAsNumber = saved.effects;
			if (Number.isFinite(saved.music)) musicVolume.valueAsNumber = saved.music;
		}
	} catch {
		// Use the markup defaults if preferences are unavailable.
	}
	music.volume = musicVolume.valueAsNumber / 100;
	musicVolume.oninput = () => {
		music.volume = musicVolume.valueAsNumber / 100;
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
	// A browser may leave the context suspended until a user gesture.
	async function unlock() {
		if (!enabled.checked || context?.state === "running") return;
		try {
			context ??= new AudioContext();
			await context.resume();
		} catch {
			if (enabled.checked)
				status.textContent = "Interaja com a página para liberar o áudio.";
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
	// Capture gestures before the map handles dragging or cancels a click.
	function onInteraction() {
		void unlock();
		if (music.paused) syncMusic();
	}
	for (const event of [
		"pointerdown",
		"pointerup",
		"touchend",
		"keydown",
		"click",
	])
		window.addEventListener(event, onInteraction, {
			capture: true,
			passive: true,
		});
	effectsVolume.onchange = () => signal("gain");

	function updateMusicButtons() {
		const label = musicEnabled ? "Desativar música" : "Ativar música";
		toggle.textContent = label;
		loginToggle.textContent = label;
	}

	function toggleMusic() {
		musicEnabled = !musicEnabled;
		save();
		updateMusicButtons();
		status.textContent = "";
		syncMusic();
	}
	function syncMusic() {
		if (!musicEnabled || document.hidden) {
			music.pause();
			return;
		}
		if (!music.paused) return;
		if (!music.src) music.src = "/assets/bosque-dos-pequenos.mp3";
		// Call play synchronously within the gesture if autoplay was denied.
		music.play().catch((error) => {
			if (!musicEnabled || document.hidden || !music.paused) return;
			if (error.name === "AbortError") return;
			status.textContent =
				error.name === "NotAllowedError"
					? "Clique ou toque na página para iniciar a música."
					: "Não foi possível reproduzir a música.";
		});
	}
	music.onplaying = () => {
		status.textContent = "";
	};
	window.addEventListener("pageshow", syncMusic);
	toggle.onclick = toggleMusic;
	loginToggle.onclick = toggleMusic;
	document.addEventListener("visibilitychange", syncMusic);
	updateMusicButtons();
	syncMusic();
	return { signal };
}

let pendingBuild = null;
function buildAt(tile) {
	if (!synced || pendingBuild || tool === "select") return;
	const action = { type: "build", x: tile.x, y: tile.y, building: tool };
	if (sendAction(action)) pendingBuild = { ...action, command: state.nextCommand };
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
		x: Math.min(state.terrain.length - 1, Math.max(0, from.x + delta[0])),
		y: Math.min(state.terrain.length - 1, Math.max(0, from.y + delta[1])),
	};
	renderSelection();
	draw();
	if (mapViewport.classList.contains("zoomed")) {
		const pos = iso(selected.x, selected.y);
		const p = screenPoint(pos.x, pos.y + 16);
		mapViewport.scrollTo(
			(p.x * canvas.clientWidth) / 960 - mapViewport.clientWidth / 2,
			(p.y * canvas.clientHeight) / 650 - mapViewport.clientHeight / 2,
		);
	}
});

function renderGuide(view) {
	const house = view?.objectives.find((g) => g.id === "shelter");
	const lab = view?.objectives.find((g) => g.id === "lab");
	const research = view?.projects.find((r) => r.id === "logistics");
	if (!house || !lab || !research) {
		guideButton.hidden = true;
		guide.close();
		return;
	}
	const count =
		Number(house.claimed) + Number(lab.claimed) + Number(state.level >= 2) + Number(research.done);
	guideButton.hidden = false;
	const write = (id, value) => {
		const node = element(id);
		if (node.textContent !== value) node.textContent = value;
	};
	write("guide-count", `${count} de 4`);
	const action = element("guide-action");
	function show(title, tip, label, run) {
		write("guide-title", title);
		write("guide-tip", tip);
		if (!run && document.activeElement === action) guide.querySelector("header button").focus();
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
				guide.close();
				openCreatures();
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
				guide.close();
				document.querySelector(`[data-tool="${goal.building}"]`).click();
				mapViewport.focus({ preventScroll: true });
				mapViewport.scrollIntoView({ block: "center" });
			},
		);
	}
	if (state.level < 2 && view.colonyUpgrade)
		return show(
			"Evolua a colônia para N2",
			`Junte ${view.requiredXp} XP e os cinco materiais. Clique no nível da barra de XP ou abra o centro e confirme a evolução. ${colonyUnlock(2)} A colônia N3 libera as próximas melhorias.`,
			"Abrir centro da colônia",
			() => {
				guide.close();
				openColonyUpgrade();
			},
		);
	if (research.done)
		return show(
			"Primeiros passos concluídos",
			"Selecione uma criatura e consulte Pesquisa e evolução para ver a próxima melhoria.",
		);
	if (!lab.completed) return offerBuilding(lab);
	if (!research.available)
		return show(
			"Prepare a pesquisa",
			`Alcance o nível ${research.level} da colônia e o nível ${research.lab} do laboratório. Consulte as metas em Progresso da colônia.`,
			"Ver metas",
			() => {
				guide.close();
				openMissions();
			},
		);
	if (missing(research.cost)) return;
	show(
		`Pesquise ${research.title}`,
		`${research.description}. Custo de ${price(research.cost)}.`,
		"Pesquisar Logística",
		() => sendAction({ type: "research", project: research.id }),
	);
}
