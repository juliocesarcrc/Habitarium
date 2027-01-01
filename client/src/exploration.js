import { paint } from "./art.js";
import { creatureSkin, mapArt } from "./sprites.js";
import { fieldPose } from "./fieldMotion.js";
const get = (id) => document.getElementById(`wild${id ? `-${id}` : ""}`);
const labels = { strike: "Investida", shell: "Carapaça", mend: "Cura" };
function contents(b) {
	return [
		...Object.entries(b.materials).map(([k, n]) => `${n} ${k}`),
		...b.eggs.map((e) => `Ovo ${e}`),
		b.seals ? `${b.seals} selo(s)` : "",
	]
		.filter(Boolean)
		.join(" · ");
}
export function explorationPanel(send, confirm) {
	const dialog = get(),
		canvas = get("map"),
		mini = get("mini");
	let run,
		selected = "",
		team = [],
		owner,
		pan,
		drag,
		frame,
		old,
		changed = 0,
		origin,
		scale;
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	let zoom = 1,
		hits = [],
		ground = [],
		visible = new Set();
	const units = () =>
		run.party.filter((u) => u.hp && (!selected || selected === u.id));
	function order(name, extra = {}) {
		if (run)
			send({
				type: "field",
				run: run.id,
				order: name,
				...(selected ? { unit: selected } : {}),
				...extra,
			});
	}
	function reset() {
		dialog.close();
		run = null;
		team = [];
		selected = "";
		pan = null;
		owner = null;
		old = null;
	}
	get("start").onclick = () => {
		if (run) {
			dialog.showModal();
			pan = null;
			controls();
			draw();
		} else send({ type: "explore", team });
	};
	get("unpack").onclick = () => send({ type: "unpack" });
	get("mode").onchange = (e) => order("mode", { mode: e.target.value });
	for (const name of ["skill", "loot", "potion"])
		get(name).onclick = () => order(name);
	get("camp").onclick = () => {
		selected = "";
		pan = null;
		order("camp");
	};
	get("exit").onclick = () => order("exit");
	get("abandon").onclick = () => {
		const id = run.id;
		confirm(
			"Abandonar exploração?",
			"Você perderá todos os ovos, selos e metade dos materiais.",
			"Volte ao acampamento para guardar tudo.",
			"Abandonar",
			() => {
				if (run?.id === id) order("abandon");
			},
		);
	};
	get("center").onclick = () => {
		pan = null;
		draw();
	};
	function update(p) {
		if (!p.adventure) return;
		if (owner !== p.id) {
			reset();
			owner = p.id;
		}
		const a = p.adventure,
			post = p.buildings.find((b) => b.type === "posto");
		const roster = p.creatures.filter((c) => c.role === "guerreiro");
		const ready = (c) =>
			!(a.injuries[c.id] > Date.now()) && c.activity !== "resting" && !c.cargo;
		team = team.filter((id) => roster.some((c) => c.id === id && ready(c)));
		const before = run;
		run = a.run;
		get("setup").hidden = false;
		get("info").textContent = run
			? `Equipe em campo · ${run.biome[0]}`
			: !post
				? "Construa um Posto de Exploração."
				: !roster.length
					? "Você precisa de um guerreiro."
					: "Escolha 1–3 guerreiros · " +
						a.remaining +
						" partidas hoje. Volte ao acampamento para guardar os achados. Derrota conserva 25% dos materiais e perde ovos e selos. Caídos descansam 5 min.";
		get("report").textContent = a.receipt?.summary ?? "";
		get("unpack").hidden = !contents(a.pending);
		get("unpack").textContent = `Recolher · ${contents(a.pending)}`;
		const list = get("roster");
		list.hidden = !!run || !post;
		const key = JSON.stringify([
			!!post,
			!!run,
			a.remaining,
			roster.map((c) => [c.id, c.level, ready(c)]),
		]);
		if (list.dataset.key !== key) {
			list.dataset.key = key;
			list.replaceChildren(
				...roster.map((c) => {
					const b = document.createElement("button");
					b.dataset.id = c.id;
					b.textContent =
						c.species +
						" #" +
						(p.creatures.indexOf(c) + 1) +
						" · N" +
						c.level +
						(!ready(c) ? " · recuperando" : "");
					b.onclick = () => {
						team = team.includes(c.id)
							? team.filter((id) => id !== c.id)
							: [...team, c.id];
						choose();
					};
					return b;
				}),
			);
		}
		function choose() {
			for (const [i, b] of [...list.children].entries()) {
				const active = team.includes(b.dataset.id);
				b.setAttribute("aria-pressed", active);
				b.disabled = !ready(roster[i]) || (!active && team.length >= 3);
			}
			get("start").disabled = !run && (!post || !team.length || !a.remaining);
		}
		choose();
		get("start").textContent = run ? "Retomar exploração" : "Partir";
		if (!run) {
			if (before) {
				dialog.close();
				if (!document.getElementById("expedition").open)
					document.getElementById("expedition").showModal();
			}
			return;
		}
		if (before?.id !== run.id) {
			selected = "";
			pan = null;
			old = null;
			if (document.getElementById("expedition").open && !dialog.open)
				dialog.showModal();
		} else if (run.tick !== before.tick) {
			old = before;
			changed = performance.now();
		}
		if (run.tiles !== before?.tiles || run.id !== before?.id)
			ground = Array.from(run.tiles, (tile, i) =>
				tile === "?" ? -1 : i,
			).filter((i) => i >= 0);
		visible = new Set(run.visible);
		if (dialog.open) {
			controls();
			draw();
		}
	}
	function controls() {
		if (!units().length) selected = "";
		get("title").textContent =
			run.biome[0] +
			" · N" +
			run.level +
			(run.rain ? " · Chuva" : "") +
			(run.fog ? " · Esporos" : "");
		get("mode").value = run.mode;
		const buttons = get("party");
		if (buttons.dataset.run !== run.id) {
			buttons.dataset.run = run.id;
			buttons.replaceChildren(
				...[null, ...run.party].map((u) => {
					const b = document.createElement("button");
					b.onclick = () => {
						selected = u?.id ?? "";
						pan = null;
						controls();
						draw();
					};
					return b;
				}),
			);
		}
		[null, ...run.party].forEach((u, i) => {
			const b = buttons.children[i];
			b.disabled = !!u && !u.hp;
			b.setAttribute("aria-pressed", selected === (u?.id ?? ""));
			b.textContent = u
				? u.species +
					" " +
					u.hp +
					"/" +
					u.maxHp +
					(u.poison ? " ☠" : "") +
					(u.stuck ? " 🕸" : "") +
					(u.shield ? " 🛡" : "")
				: "Grupo";
		});
		const active = units();
		get("skill").textContent =
			active.length === 1
				? labels[active[0].skill] +
					(active[0].cooldown ? ` ${active[0].cooldown}s` : "")
				: "Habilidades";
		get("skill").disabled = !active.some(
			(u) =>
				!u.cooldown &&
				(u.skill !== "strike" || run.foes.some((f) => dist(f.pos, u.pos) <= 2)),
		);
		get("potion").hidden = !run.potion;
		get("loot").hidden = !run.chest;
		get("loot").textContent = `Abrir · ${run.chest?.name ?? ""}`;
		get("loot").disabled = !active.some(
			(u) => run.chest && dist(u.pos, run.chest.pos) <= 1,
		);
		get("exit").hidden = run.party.some((u) => u.hp && u.pos !== run.camp);
		get("bag").textContent =
			"🎒 " +
			Object.values(run.bag.materials).reduce((a, b) => a + b, 0) +
			"/" +
			run.limit +
			" · " +
			(contents(run.bag) || "Vazia") +
			(run.opened ? " · Baú coletado" : "");
		get("log").textContent = run.log.slice(0, 2).join("  •  ");
	}
	const xy = (i) => [i % run.size, Math.floor(i / run.size)];
	const dist = (a, b) =>
		Math.abs(xy(a)[0] - xy(b)[0]) + Math.abs(xy(a)[1] - xy(b)[1]);
	const iso = (i) => {
		const [x, y] = xy(i);
		return [(x - y) * scale, ((x + y) * scale) / 2];
	};
	const point = (i) => iso(i).map((v, k) => v + origin[k]);
	function setZoom(value) {
		const next = Math.min(2, Math.max(0.65, value));
		if (pan)
			pan = pan.map((v, i) => {
				const center = (i ? canvas.clientHeight : canvas.clientWidth) / 2;
				return center + ((v - center) * next) / zoom;
			});
		zoom = next;
		get("center").textContent = `◎ ${Math.round(zoom * 100)}%`;
		draw();
	}
	const pointers = new Map();
	let pinch;
	function span() {
		const [a, b] = pointers.values();
		return Math.hypot(a.x - b.x, a.y - b.y);
	}
	get("in").onclick = () => setZoom(zoom + 0.15);
	get("out").onclick = () => setZoom(zoom - 0.15);
	canvas.onwheel = (e) => {
		e.preventDefault();
		setZoom(zoom - Math.sign(e.deltaY) * 0.1);
	};
	mini.onclick = (e) => {
		const rect = mini.getBoundingClientRect();
		const x = Math.floor(((e.clientX - rect.left) * run.size) / rect.width),
			y = Math.floor(((e.clientY - rect.top) * run.size) / rect.height);
		const [a, b] = iso(y * run.size + x);
		pan = [canvas.clientWidth / 2 - a, canvas.clientHeight / 2 - b];
		draw();
	};
	function draw() {
		cancelAnimationFrame(frame);
		if (!dialog.open || !run || document.hidden) return;
		const w = canvas.clientWidth,
			h = canvas.clientHeight,
			dpr = Math.min(devicePixelRatio, 2);
		if (!w || !h) return;
		const ctx = canvas.getContext("2d"),
			m = mini.getContext("2d");
		if (
			canvas.width !== Math.round(w * dpr) ||
			canvas.height !== Math.round(h * dpr)
		) {
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
		}
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		ctx.clearRect(0, 0, w, h);
		scale = Math.max(24, Math.min(w / 10, h / 7, 54)) * zoom;
		const now = performance.now(),
			elapsed = now - changed;
		const t = reduced.matches ? 1 : Math.min(1, elapsed / (run.tickMs ?? 1000));
		const active = units(),
			trail = new Set(active.flatMap((u) => u.path));
		const actors = [...run.foes, ...run.party]
			.filter((u) => u.hp)
			.map((u) => {
				const prior =
					old?.party.find((o) => o.id === u.id) ??
					old?.foes.find((o) => o.id === u.id);
				const pose = fieldPose(u, prior?.pos, run.size, t);
				return {
					u,
					prior,
					pose,
					x: (pose.x - pose.y) * scale,
					y: ((pose.x + pose.y) * scale) / 2,
				};
			});
		const focus = actors.find((a) => a.u === active[0]);
		if (!focus) return;
		origin = pan ?? [w / 2 - focus.x, h * 0.53 - focus.y];
		const step = 120 / run.size;
		m.fillStyle = "#0e252d";
		m.fillRect(0, 0, 120, 120);
		function mark(i, color, radius = 0) {
			const [x, y] = xy(i);
			m.fillStyle = color;
			m.fillRect(
				x * step - radius,
				y * step - radius,
				Math.ceil(step) + 2 * radius,
				Math.ceil(step) + 2 * radius,
			);
		}
		function sprite(sheet, id, x, y, size, fallback) {
			if (paint(ctx, sheet, id, x - size / 2, y - size * 0.86, size)) return;
			ctx.fillStyle = "#fff";
			ctx.textAlign = "center";
			ctx.font = `${size * 0.73}px sans-serif`;
			ctx.fillText(fallback, x, y);
		}
		function shadow(x, y, s) {
			ctx.fillStyle = "#071f2c56";
			ctx.beginPath();
			ctx.ellipse(x, y, s * 0.39, s * 0.14, 0, 0, Math.PI * 2);
			ctx.fill();
		}
		const objects = [];
		for (const i of ground) {
			const tile = run.tiles[i],
				lit = visible.has(i),
				[x, y] = point(i);
			mark(
				i,
				tile === "~"
					? "#39a6ca"
					: tile !== "."
						? "#294045"
						: lit
							? "#b6df96"
							: "#648971",
			);
			if (x < -scale || y < -scale || x > w + scale || y > h + 2 * scale)
				continue;
			const water = tile === "~";
			ctx.beginPath();
			ctx.moveTo(x - scale, y);
			ctx.lineTo(x, y - scale / 2);
			ctx.lineTo(x + scale, y);
			ctx.lineTo(x, y + scale / 2);
			ctx.closePath();
			ctx.fillStyle = water ? "#2692b7" : run.biome[3];
			ctx.fill();
			ctx.globalAlpha = water ? 0.95 : 0.52;
			paint(
				ctx,
				"terrain",
				water ? "water" : i % 9 === 4 ? "flowers" : "grass",
				x - scale - 0.5,
				y - scale / 2 - 0.25,
				2 * scale + 1,
				scale + 0.5,
			);
			ctx.globalAlpha = 1;
			ctx.fillStyle = lit
				? tile === "."
					? "#ffffe207"
					: "#06252133"
				: "#092538a8";
			ctx.fill();
			ctx.strokeStyle = "#08383428";
			ctx.lineWidth = 1;
			ctx.stroke();
			if (tile === "#" || tile === "^") objects.push({ x, y, lit, tile, i });
			if (trail.has(i)) {
				ctx.beginPath();
				ctx.arc(x, y, scale * 0.087, 0, Math.PI * 2);
				ctx.fillStyle = "#ffe999";
				ctx.fill();
				ctx.strokeStyle = "#976731";
				ctx.stroke();
			}
		}
		// Camada de objetos após o chão para preservar a copa das árvores.
		const scenery = {
			madeira: ["madeira", "madeira", "madeira"],
			agua: ["madeira", "Cogumelo", "planta"],
			cristal: ["cristal", "pedra", "cristal"],
			pedra: ["pedra", "Cogumelo", "pedra"],
			polen: ["planta", "polen", "madeira"],
			egg: ["madeira", "cristal", "Cogumelo"],
			seal: ["pedra", "torre", "madeira"],
		};
		for (const { x, y, lit, tile, i } of objects.sort((a, b) => a.y - b.y)) {
			const rock = tile === "^";
			const id = rock ? "pedra" : scenery[run.biome[1]][i % 3];
			const size = scale * (rock ? 1.17 : 1.47 + (i % 4) * 0.07);
			ctx.globalAlpha = lit ? 1 : 0.42;
			shadow(x, y, size);
			sprite(
				id === "planta" || id === "Cogumelo" ? "field" : "colony",
				id,
				x,
				y + scale * 0.13,
				size,
				rock ? "🪨" : run.biome[2],
			);
		}
		ctx.globalAlpha = 1;
		function prop(n, sheet, id, size, fallback) {
			const [x, y] = point(n);
			shadow(x, y, scale * size);
			sprite(sheet, id, x, y, scale * size, fallback);
		}
		prop(run.camp, "field", "posto", 1.58, "🏕️");
		mark(run.camp, "#fff");
		for (const n of run.clues) prop(n, "icons", "alerta", 0.77, "⚠️");
		const eventArt = {
			"Fonte de cura": ["colony", "agua"],
			"Ovo abandonado": ["eggs", "Comum"],
			"Cristal instável": ["colony", "cristal"],
			"Ninho abandonado": ["colony", "ninho"],
			"Aliado ferido": ["icons", "guerreiro"],
			"Tesouro enterrado": ["icons", "selos"],
		};
		for (const f of run.finds) {
			const [sheet, id] = eventArt[f.label[0]] ?? ["field", f.label[0]];
			prop(f.pos, sheet, id, 0.94, f.label[1]);
		}
		if (run.chest) {
			prop(run.chest.pos, "field", "bau", run.chest.twitch ? 1.19 : 1.08, "🧰");
			mark(run.chest.pos, "#ffc734", 1);
		}
		for (const u of active)
			if (u.path.length) {
				const [x, y] = point(u.path.at(-1));
				ctx.strokeStyle = "#ffed94";
				ctx.lineWidth = 2;
				ctx.beginPath();
				ctx.ellipse(x, y, scale * 0.48, scale * 0.22, 0, 0, Math.PI * 2);
				ctx.stroke();
			}
		hits = [];
		for (const { u, pose, prior, x: px, y: py } of actors.sort(
			(a, b) => a.y - b.y,
		)) {
			const group = actors.filter((a) => a.u.pos === u.pos);
			const rank = group.findIndex((a) => a.u === u);
			const x = origin[0] + px + (rank - (group.length - 1) / 2) * scale * 0.72;
			const y = origin[1] + py + (u.pos === run.camp ? scale * 0.24 : 0);
			const size = scale * (u.species ? 1.13 : 1.02);
			mark(u.pos, u.species ? "#63ffd2" : "#ff7358", 1);
			hits.push({ u, x, y: y - size * 0.38, size });
			shadow(x, y, size);
			if (active.includes(u) || active.some((v) => v.target === u.id)) {
				ctx.strokeStyle = u.species ? "#ffeb84" : "#ff6f49";
				ctx.lineWidth = 2.4;
				ctx.beginPath();
				ctx.ellipse(x, y, size * 0.47, size * 0.2, 0, 0, Math.PI * 2);
				ctx.stroke();
			}
			ctx.save();
			ctx.translate(x, y);
			if (pose.right) ctx.scale(-1, 1);
			const walk = pose.walking && u.species;
			const stride = mapArt.walk.frames[Math.floor(elapsed / 115) % 4];
			if (
				!walk ||
				!paint(
					ctx,
					"walking",
					`${creatureSkin(u.species)}-${stride}`,
					-size / 2,
					-size * 0.86,
					size,
				)
			)
				sprite(
					u.species ? "creatures" : "field",
					u.species ?? u.label[0],
					0,
					0,
					size,
					u.label?.[1] ?? "🛡️",
				);
			ctx.restore();
			const bar = scale * (group.length > 1 ? 0.68 : 0.94);
			ctx.fillStyle = "#10252b";
			ctx.fillRect(x - bar / 2 - 1, y - size, bar + 2, 6);
			ctx.fillStyle = u.species ? "#69ebac" : "#ff715a";
			ctx.fillRect(x - bar / 2, y - size + 1, (bar * u.hp) / u.maxHp, 4);
			if (prior && prior.hp > u.hp && t < 1) {
				ctx.font = "bold 16px sans-serif";
				ctx.textAlign = "center";
				ctx.fillStyle = "#fff2be";
				ctx.strokeStyle = "#792724";
				ctx.lineWidth = 3;
				const value = String(u.hp - prior.hp);
				ctx.strokeText(value, x, y - size - 4 - 22 * t);
				ctx.fillText(value, x, y - size - 4 - 22 * t);
			}
		}
		if (run.rain && !reduced.matches) {
			ctx.strokeStyle = "#d2eeff77";
			ctx.lineWidth = 1;
			ctx.beginPath();
			for (let i = 0; i < 65; i++) {
				const y = (i * 117 + now * 0.32) % h,
					x = (i * 189 + w - y * 0.2) % w;
				ctx.moveTo(x, y);
				ctx.lineTo(x - 3, y + 12);
			}
			ctx.stroke();
		}
		m.strokeStyle = "#ffe398";
		m.beginPath();
		for (const [x, y] of [
			[0, 0],
			[w, 0],
			[w, h],
			[0, h],
		]) {
			const a = (x - origin[0]) / scale,
				b = (y - origin[1]) / scale;
			m.lineTo((b + a / 2 + 0.5) * step, (b - a / 2 + 0.5) * step);
		}
		m.closePath();
		m.stroke();
		if (
			(t < 1 &&
				old &&
				actors.some((a) => a.pose.walking || a.prior?.hp > a.u.hp)) ||
			(run.rain && !reduced.matches)
		)
			frame = requestAnimationFrame(draw);
	}
	canvas.onpointerdown = (e) => {
		if (e.button !== 0) return;
		canvas.setPointerCapture(e.pointerId);
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size > 1) {
			drag = null;
			pinch = zoom / Math.max(1, span());
			return;
		}
		drag = { x: e.clientX, y: e.clientY, start: origin };
	};
	canvas.onpointermove = (e) => {
		if (!pointers.has(e.pointerId)) return;
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		if (pointers.size === 2) return setZoom(span() * pinch);
		if (!drag || !e.isPrimary) return;
		const dx = e.clientX - drag.x,
			dy = e.clientY - drag.y;
		if (Math.hypot(dx, dy) > 6) {
			drag.moved = true;
			pan = [drag.start[0] + dx, drag.start[1] + dy];
			draw();
		}
	};
	canvas.onpointercancel = (e) => {
		pointers.delete(e.pointerId);
		drag = null;
	};
	canvas.onpointerup = (e) => {
		pointers.delete(e.pointerId);
		if (!e.isPrimary) return;
		const click = drag && !drag.moved;
		drag = null;
		if (!click || !run) return;
		const rect = canvas.getBoundingClientRect(),
			x = e.clientX - rect.left,
			y = e.clientY - rect.top;
		const hit = hits.findLast(
			(item) => Math.hypot(x - item.x, y - item.y) < item.size * 0.4,
		);
		if (hit) {
			if (!hit.u.species) return order("target", { at: hit.u.pos });
			selected = selected === hit.u.id ? "" : hit.u.id;
			pan = null;
			controls();
			draw();
			return;
		}
		const a = (x - origin[0]) / scale,
			b = (y - origin[1]) / scale;
		const col = Math.round(b + a / 2),
			row = Math.round(b - a / 2),
			at = row * run.size + col;
		if (col < 0 || col >= run.size || run.tiles[at] !== ".") return;
		pan = null;
		order("move", { at });
	};
	new ResizeObserver(draw).observe(canvas);
	document.addEventListener("visibilitychange", draw);
	dialog.addEventListener("close", () => {
		pointers.clear();
		drag = null;
		cancelAnimationFrame(frame);
	});
	return { update, reset };
}
