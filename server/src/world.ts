import { expansionOffer } from "./config/expansion.config.js";
import { adventureView } from "./exploration.js";
import { affinityBonusPercent, affinityChances } from "./config/affinities.config.js";
import { affinityLoad, boostedLoad } from "./affinities.js";
import { rest } from "./config/energy.config.js";
import { eggMarket } from "./config/reproduction.config.js";
import { eggRarity } from "./breeding.js";
import { mining } from "./config/mining.config.js";
import { expedition } from "./combat.js";
import { progressionView } from "./progression.js";
import { rules, SPECIES } from "./catalog.js";

import { inheritancePercent } from "./config/individual.config.js";
import { traits, energyByGene, geneticEnergy, housing, maxEnergy, movementSpeed } from "./creatures.js";
import { buildingQuota, upgradeDuration, upgradeCost, capacity, costs, depositBonus } from "./economy.js";
import { size } from "../../shared/src/protocol.js";
import type { Player } from "./game.js";
import { taskReduction } from "./config/task-speed.config.js";
import {
	loadingTime,
	collectionSteps,
	transportAmount,
	miningAmount,
	workLeftMs,
	transportRules,
} from "./workTiming.js";

type Position = { x: number; y: number };
export function inside({ x, y }: Position, side = size) {
	return (
		Number.isInteger(x) &&
		Number.isInteger(y) &&
		x >= 0 &&
		y >= 0 &&
		x < side &&
		y < side
	);
}
type Tile = "grass" | "water" | "rock";
type Grid = Tile[][];
export type Patch = (Position & { tile: "water" | "rock" })[];
export type Landscape = {
	expansions?: Patch[];
	buildings: Position[];
	id?: string;
	mine?: Position | null;
};

function seededRandom(id: string) {
	let seed = 2166136261;
	for (const char of id) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619);
	return () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		return seed / 4294967296;
	};
}
// Two connected patches in opposite sectors leave the starting routes open.
export function generateLandscape(id: string): Grid {
	const random = seededRandom(id);
	const grid: Grid = Array.from({ length: size }, () =>
		Array(size).fill("grass"),
	);
	function grow(
		kind: Tile,
		anchor: Position,
		left: number,
		top: number,
		width: number,
		height: number,
	) {
		const cx = left + 1 + random() * (width - 2);
		const cy = top + 1 + random() * (height - 2);
		const stretch = 0.55 + random() * 1.1;
		const cells = Array.from({ length: width * height }, (_, i) => {
			const x = left + (i % width),
				y = top + Math.floor(i / width);
			return {
				x,
				y,
				score:
					(x - cx) ** 2 * stretch + (y - cy) ** 2 / stretch + random() * 2.5,
			};
		})
			.filter(({ x, y }) => !sources.some((s) => s.x === x && s.y === y))
			.sort((a, b) => a.score - b.score);
		grid[anchor.y][anchor.x] = kind;
		const count = 8 + Math.floor(random() * 7);
		for (let i = 1; i < count; i++) {
			const next = cells.find(
				({ x, y }) =>
					grid[y][x] === "grass" &&
					[
						grid[y][x - 1],
						grid[y][x + 1],
						grid[y - 1][x],
						grid[y + 1][x],
					].includes(kind),
			);
			if (!next) break;
			grid[next.y][next.x] = kind;
		}
	}
	grow("water", { x: 3, y: 10 }, 1, 8, 5, 5);
	grow("rock", { x: 10, y: 2 }, 8, 1, 5, 4);
	return grid;
}
// Original layout for existing colonies without saved source coordinates.
export const sources = [
	{ x: 3, y: 6, resource: "madeira" },
	{ x: 9, y: 6, resource: "pedra" },
	{ x: 5, y: 9, resource: "agua" },
	{ x: 6, y: 3, resource: "polen" },
] as const;
export type Site = Position & { resource: (typeof sources)[number]["resource"] | "cristal" };
export function generateSites(
	id: string,
	terrain: Grid,
	reachable: (pos: Position) => boolean,
): { sites: Site[]; mine: ReturnType<typeof createMine> } {
	const random = seededRandom(`sites:${id}`);
	// Keep a free area around the centre and leave the banks open for gathering.
	const candidates = terrain.flatMap((row, y) =>
		row.flatMap((tile, x) => {
			const pos = { x, y };
			if (
				tile !== "grass" ||
				Math.abs(x - 6) + Math.abs(y - 6) < 3 ||
				!reachable(pos)
			)
				return [];
			if (
				[row[x - 1], row[x + 1], terrain[y - 1]?.[x], terrain[y + 1]?.[x]].some(
					(t) => t === "water" || t === "rock",
				)
			)
				return [];
			return [pos];
		}),
	);
	const used: Position[] = sources.filter((s) => s.resource === "agua");
	function draw() {
		const free = candidates.filter((p) =>
			used.every((q) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) > 1),
		);
		if (!free.length) throw Error("Mapa sem espaço para fontes");
		const point = free[Math.floor(random() * free.length)];
		used.push(point);
		return point;
	}
	const sites: Site[] = sources.map((s) =>
		s.resource === "agua" ? { ...s } : { ...draw(), resource: s.resource },
	);
	return { sites, mine: { ...draw(), stock: mining.capacity, elapsed: 0 } };
}
export function createMine(
	buildings: Position[],
	tiles: Grid,
	sites: readonly Site[] = sources,
) {
	const free = (pos: Position) =>
		inside(pos) &&
		tiles[pos.y][pos.x] === "grass" &&
		![...sites, ...buildings].some((b) => b.x === pos.x && b.y === pos.y);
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
export function sourcesFor(p: Pick<Player, "sites" | "mine">) {
	const base = p.sites ?? sources;
	return p.mine
		? [...base, { resource: "cristal" as const, x: p.mine.x, y: p.mine.y }]
		: base;
}
export function placement(p: Player, target: Position) {
	if (!inside(target, size + p.expansions.length)) return "Posição inválida.";
	const { x, y } = target;
	if (sourcesFor(p).some((s) => s.x === x && s.y === y))
		return "Ponto de coleta reservado.";
	if (p.creatures.some((c) => c.position.x === x && c.position.y === y))
		return "Espaço ocupado por criatura.";
	if (p.buildings.some((b) => b.x === x && b.y === y)) return "Espaço ocupado.";
	if (terrainFor(p)[y][x] !== "grass")
		return "Só é possível construir na grama.";
	return undefined;
}
export function terrainFor(p: Landscape) {
	const terrain = generateLandscape(p.id ?? "");
	for (const patch of p.expansions ?? []) {
		for (const row of terrain) row.push("grass");
		terrain.push(Array(terrain.length + 1).fill("grass"));
		for (const { x, y, tile } of patch) terrain[y][x] = tile;
	}
	if (p.mine && inside(p.mine, terrain.length)) terrain[p.mine.y][p.mine.x] = "grass";
	// Preserve existing structures from maps created before terrain was introduced.
	for (const b of p.buildings) if (inside(b, terrain.length)) terrain[b.y][b.x] = "grass";
	return terrain;
}
// Banks are usable grass, not reserved building sites.
export function banksFor(p: Player, terrain = terrainFor(p)) {
	const occupied = new Set(
		[...p.buildings, ...sourcesFor(p)].map((b) => b.y * terrain.length + b.x),
	);
	return terrain.flatMap((row, y) =>
		row.flatMap((tile, x) => {
			if (tile !== "grass" || occupied.has(y * terrain.length + x)) return [];
			const around = [
				row[x - 1],
				row[x + 1],
				terrain[y - 1]?.[x],
				terrain[y + 1]?.[x],
			];
			const resource = around.includes("water")
				? "agua"
				: around.includes("rock")
					? "pedra"
					: null;
			return resource ? [{ x, y, resource } as const] : [];
		}),
	);
}
export function removalReason(p: Player, b: Player["buildings"][number]) {
	if (b.type === "centro") return "O centro é permanente.";
	if (b.type === "deposito" && Object.values(b.stock ?? {}).some((q) => q > 0))
		return "Transporte os materiais ao centro antes de remover o depósito.";
	if (
		b.type === "deposito" &&
		Object.values(p.resources).some(
			(q) => q > capacity(p) - depositBonus(p) * b.level,
		)
	)
		return "Use o estoque excedente antes de remover o depósito.";
	if (
		b.type === "casa" &&
		p.creatures.length + p.eggs.length + p.nests.length >
			housing(p.buildings.filter((other) => other !== b))
	)
		return "Faltam vagas para remover esta casa.";
	return null;
}
export function snapshotPlayer(p: Player) {
	const terrain = terrainFor(p);
	const { fishingSeed: _seed, workPhase: _phase, sites: _sites, expansions: _expansions, ...visible } = p;
	return {
		...visible,
		adventure: adventureView(p),
		expansion: expansionOffer(p.expansions.length),
		creatures: p.creatures.map((c) => ({
			...c,
			speed: movementSpeed(c),
			breeder: traits[c.species].breeder,
			worker: traits[c.species].worker,
			baseLoad: traits[c.species].load,
			transportAmount: transportAmount(c),
			miningLoad: affinityLoad(c, "cristal", miningAmount(c)),
			transportLoad: c.affinities.length && (c.role === "carregador" || c.role === "trabalhador")
				? boostedLoad(transportAmount(c))
				: undefined,
			energyByGene: energyByGene(c),
			maxEnergy: maxEnergy(c),
			geneticEnergy: geneticEnergy(c),
			taskReduction: taskReduction[SPECIES[c.species].rarity],
			loadingSeconds:
				c.role === "carregador" || c.role === "trabalhador"
					? loadingTime(c)
					: undefined,
			collectionSeconds:
				c.role === "trabalhador" ? collectionSteps(c) : undefined,
			workLeftMs: workLeftMs(p, c),
		})),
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
		discoveries: [...new Set([...p.progress.discoveries, ...p.creatures.map((c) => c.species)])],
		eggMarket,
		genetics: { inheritancePercent, affinityChances, affinityBonusPercent, rules, fusionCost: rules.fusionCost },
		eggs: p.eggs.map((e) => ({
			id: e.id,
			parents: e.parents,
			readyAt: e.readyAt,
			incubator: e.incubator,
			createdAt: e.createdAt,
			rarity: eggRarity(e),
		})),
		sources: sourcesFor(p),
		banks: banksFor(p, terrain),
		mining,
		buildings: p.buildings.map((b) => ({
			...b,
			localCapacity:
				b.type === "deposito" ? depositBonus(p) * b.level : undefined,
			upgrade: upgradeCost(b),
			upgradeSeconds: upgradeDuration(b.type, b.level),
			removalReason: removalReason(p, b),
		})),
		rest,
		transportRules,
		housing: housing(p.buildings),
		capacity: capacity(p),
		costs,
		buildingQuotas: Object.fromEntries((Object.keys(costs) as (keyof typeof costs)[]).map(
			(type) => [type, buildingQuota(p, type)],
		)),
		terrain,
	};
}
