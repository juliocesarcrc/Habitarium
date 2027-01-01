import { appearances, buildingSheet, creatureSkin, sheets, spriteFrame } from "./sprites.js";
type Sheet = keyof typeof sheets;
const images = new Map<Sheet, HTMLImageElement>();

export async function loadArt(redraw: () => void) {
	await Promise.all(
		(Object.keys(sheets) as Sheet[]).map(async (key) => {
			const image = new Image();
			image.src = `/assets/${key}${key === "terrain" ? ".svg" : ".png"}`;
			try {
				await image.decode();
			} catch {
				console.warn("Folha indisponível", key);
				return;
			}
			const sheet = sheets[key];
			if (
				image.naturalWidth !== sheet.columns * sheet.width ||
				image.naturalHeight !==
					Math.ceil(sheet.ids.length / sheet.columns) * sheet.height
			) {
				console.warn("Dimensões incompatíveis", key, image.naturalWidth, image.naturalHeight);
				return;
			}
			images.set(key, image);
		}),
	);
	redraw();
}

function frame(sheet: Sheet, id: string) {
	if (sheet === "creatures") {
		if (!Object.hasOwn(appearances, id)) return;
		return spriteFrame(sheet, creatureSkin(id as keyof typeof appearances));
	}
	return spriteFrame(sheet, id);
}

export function paint(
	ctx: CanvasRenderingContext2D,
	sheet: Sheet,
	id: string,
	x: number,
	y: number,
	width: number,
	height = width,
) {
	if (sheet === "colony") sheet = buildingSheet(id);
	const image = images.get(sheet);
	if (!image) return false;
	const rect = frame(sheet, id);
	if (!rect) return false;
	ctx.drawImage(
		image,
		rect.x,
		rect.y,
		rect.width,
		rect.height,
		x,
		y,
		width,
		height,
	);
	return true;
}

// CSS reuses the same decoded sheets for panels without creating a canvas per row.
export function badge(sheet: Sheet, id: string, size = 24) {
	if (sheet === "colony") sheet = buildingSheet(id);
	const image = images.get(sheet);
	const rect = frame(sheet, id);
	if (!image || !rect) return null;
	const span = document.createElement("span");
	span.className = "sprite";
	span.setAttribute("aria-hidden", "true");
	const scale = size / rect.width;
	Object.assign(span.style, {
		width: `${size}px`,
		height: `${rect.height * scale}px`,
		backgroundImage: `url("${image.src}")`,
		backgroundSize: `${image.naturalWidth * scale}px ${image.naturalHeight * scale}px`,
		backgroundPosition: `${-rect.x * scale}px ${-rect.y * scale}px`,
	});
	return span;
}

type Colony = ReturnType<
	typeof import("../../server/src/world.js").snapshotPlayer
>;
type Tile = { x: number; y: number };
type Cue = {
	kind: "building" | "creature" | "egg" | "level" | "gain";
	tile: Tile;
	label: string;
	color: string;
	icon?: string;
};
const gold = "#ffe18c",
	mint = "#adf9cb",
	sky = "#bcecff";

// Only compare public fields of consecutive views of the same colony.
export function colonyCues(before: Colony | null, after: Colony): Cue[] {
	if (!before || before.id !== after.id) return [];
	const cues: Cue[] = [];
	const same = (a: Tile, b: Tile) => a.x === b.x && a.y === b.y;
	const buildings = new Map(before.buildings.map((b) => [`${b.x},${b.y}`, b]));
	for (const b of after.buildings) {
		const old = buildings.get(`${b.x},${b.y}`);
		if (old?.type !== b.type || old.level < b.level)
			cues.push({
				kind: "building",
				tile: b,
				label: `Nível ${b.level}`,
				color: gold,
			});
	}
	const prior = new Map(before.creatures.map((c) => [c.id, c]));
	for (const c of after.creatures) {
		if (!c.position) continue;
		const old = prior.get(c.id);
		if (!old || old.level < c.level)
			cues.push({
				kind: "creature",
				tile: c.position,
				label: old
					? `Nível ${c.level}`
					: c.origin?.method === "fuse"
						? "Fusão"
						: "Nasceu!",
				color: sky,
			});
	}
	for (const egg of after.eggs ?? []) {
		if (
			egg.incubator &&
			!before.eggs?.some((e) => e.id === egg.id && e.incubator)
		)
			cues.push({
				kind: "egg",
				tile: egg.incubator,
				label: "Incubando",
				color: sky,
			});
	}
	for (const n of before.nests ?? []) {
		if (
			!after.nests?.some((job) => same(job, n) && job.startedAt === n.startedAt)
		)
			cues.push({ kind: "egg", tile: n, label: "Ovo pronto", color: sky });
	}
	const center = after.buildings.find((b) => b.type === "centro");
	if (center) {
		if (after.level > before.level)
			cues.push({
				kind: "level",
				tile: center,
				label: `Colônia N${after.level}`,
				color: gold,
			});
		for (const key of Object.keys(
			after.resources,
		) as (keyof Colony["resources"])[]) {
			const delta = after.resources[key] - before.resources[key];
			if (delta > 0)
				cues.push({
					kind: "gain",
					tile: center,
					icon: key,
					label: `+${delta}`,
					color: mint,
				});
		}
	}
	return cues;
}

type Burst = { x: number; y: number; start: number; cue: Cue };
const lifetime = 1350;
export function mapEffects(project: (x: number, y: number) => Tile) {
	let active: Burst[] = [];
	return {
		clear() {
			active = [];
		},
		push(cues: Cue[], now: number) {
			for (const cue of cues) {
				const { x, y } = project(cue.tile.x, cue.tile.y);
				active = active.filter(
					(b) =>
						now - b.start < lifetime &&
						!(
							b.x === x &&
							b.y === y &&
							b.cue.icon === cue.icon &&
							b.cue.label === cue.label
						),
				);
				active.push({ x, y, start: now, cue });
			}
			active = active.slice(-12);
		},
		draw(ctx: CanvasRenderingContext2D, now: number) {
			if (!active.length) return false;
			active = active.filter((b) => now - b.start < lifetime);
			const slots = new Map<string, number>();
			ctx.save();
			ctx.font = "bold 13px system-ui";
			ctx.textBaseline = "middle";
			ctx.textAlign = "center";
			for (const { x, y, start, cue } of active) {
				const t = (now - start) / lifetime;
				const key = `${x},${y}`;
				const slot = slots.get(key) ?? 0;
				let cy = y - 39 - 23 * (1 - (1 - t) ** 3);
				if (slot) cy = Math.min(cy, slot - 23);
				cy = Math.max(12, cy);
				slots.set(key, cy);
				ctx.globalAlpha = Math.min(1, (1 - t) * 4);
				if (!cue.icon && t < 0.6) {
					ctx.strokeStyle = cue.color;
					ctx.lineWidth = 2;
					ctx.beginPath();
					ctx.ellipse(x, y + 16, 16 + 30 * t, 8 + 15 * t, 0, 0, Math.PI * 2);
					ctx.stroke();
				}
				const withIcon = cue.icon && images.has("icons");
				const label =
					cue.icon && !withIcon ? `${cue.label} ${cue.icon}` : cue.label;
				const width = ctx.measureText(label).width + 16 + (withIcon ? 20 : 0);
				ctx.fillStyle = "#14382ff2";
				ctx.beginPath();
				ctx.roundRect(x - width / 2, cy - 10, width, 20, 10);
				ctx.fill();
				if (cue.icon)
					paint(ctx, "icons", cue.icon, x - width / 2 + 5, cy - 9, 18);
				ctx.fillStyle = cue.color;
				ctx.fillText(label, x + (withIcon ? 10 : 0), cy);
			}
			ctx.restore();
			return active.length > 0;
		},
	};
}

export function workCountdown(remainingMs: number) {
	if (remainingMs <= 0) return "";
	if (remainingMs >= 1000) return `${Math.ceil(remainingMs / 1000)} s`;
	return `0,${Math.min(9, Math.ceil(remainingMs / 100))} s`;
}
