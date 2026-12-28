import { eggMarket } from "./reproduction.config.js";
import { eggRarity } from "./breeding.js";
import { mining } from "./mining.config.js";
import { expedition } from "./combat.js";
import { progressionView } from "./progression.js";
import { rules, recipes } from "./catalog.js";

import { housing } from "./creatures.js";
import { upgradeCost } from "./economy.js";
import { capacity, costs } from "./economy.js";
import { size } from "../../shared/src/protocol.js";
import type { Player } from "./game.js";

type Position = { x: number; y: number };
export function inside({ x, y }: Position) {
	return (
		Number.isInteger(x) &&
		Number.isInteger(y) &&
		x >= 0 &&
		y >= 0 &&
		x < size &&
		y < size
	);
}
function terrain(x: number, y: number) {
	if ((x - 3) ** 2 + (y - 10) ** 2 <= 4) return "water";
	if (x >= 10 && x <= 12 && y >= 2 && y <= 4 && x + y !== 14) return "rock";
	return "grass";
}
const tiles = Array.from({ length: size }, (_, y) =>
	Array.from({ length: size }, (_, x) => terrain(x, y)),
);
export const sources = [
	{ x: 3, y: 6, resource: "madeira" },
	{ x: 9, y: 6, resource: "pedra" },
	{ x: 5, y: 9, resource: "agua" },
	{ x: 6, y: 3, resource: "polen" },
] as const;
export function createMine(buildings: Position[]) {
	const free = (pos: Position) =>
		inside(pos) &&
		tiles[pos.y][pos.x] === "grass" &&
		![...sources, ...buildings].some((b) => b.x === pos.x && b.y === pos.y);
	const preferred = mining.position;
	const distance = (p: Position) =>
		Math.abs(p.x - preferred.x) + Math.abs(p.y - preferred.y);
	const pos = free(preferred)
		? preferred
		: tiles
				.flatMap((row, y) => row.map((_, x) => ({ x, y })))
				.sort((a, b) => distance(a) - distance(b))
				.find(free);
	return pos ? { ...pos, stock: mining.capacity, elapsed: 0 } : null;
}
export function sourcesFor(p: Player) {
	return p.mine
		? [...sources, { resource: "cristal" as const, x: p.mine.x, y: p.mine.y }]
		: sources;
}
export function placement(p: Player, target: Position) {
	if (!inside(target)) return "Posição inválida.";
	const { x, y } = target;
	if (sourcesFor(p).some((s) => s.x === x && s.y === y))
		return "Ponto de coleta reservado.";
	if (p.creatures.some((c) => c.position.x === x && c.position.y === y))
		return "Espaço ocupado por criatura.";
	if (p.buildings.some((b) => b.x === x && b.y === y)) return "Espaço ocupado.";
	if (tiles[y][x] !== "grass") return "Só é possível construir na grama.";
	return undefined;
}
export function terrainFor(p: Pick<Player, "buildings">) {
	const terrain = tiles.map((row) => row.slice());
	// Preserve existing structures from maps created before terrain was introduced.
	for (const b of p.buildings) if (inside(b)) terrain[b.y][b.x] = "grass";
	return terrain;
}
export function snapshotPlayer(p: Player) {
	const { workPhase: _phase, ...visible } = p;
	return {
		...visible,
		social: {
			blocked: p.social.blocked ?? [],
			links: p.social.links,
			notifications: p.social.notifications,
		},
		nests: p.nests.map(({ x, y, breeders, startedAt, finishesAt }) => ({
			x,
			y,
			breeders,
			startedAt,
			finishesAt,
		})),
		expedition: expedition(p),
		progression: progressionView(p),
		discoveries: [...new Set(p.creatures.map((c) => c.species))],
		eggMarket,
		genetics: { rules, recipes, fusionCost: rules.fusionCost },
		eggs: p.eggs.map((e) => ({
			id: e.id,
			parents: e.parents,
			readyAt: e.readyAt,
			incubator: e.incubator,
			createdAt: e.createdAt,
			rarity: eggRarity(e),
		})),
		sources: sourcesFor(p),
		mining,
		buildings: p.buildings.map((b) => ({ ...b, upgrade: upgradeCost(b) })),
		housing: housing(p.buildings),
		capacity: capacity(p),
		costs,
		terrain: terrainFor(p),
	};
}
