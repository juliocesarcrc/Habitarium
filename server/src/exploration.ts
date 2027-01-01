import { randomInt, randomUUID } from "node:crypto";
import {
	rarities,
	type Action,
	type Rarity,
} from "../../shared/src/protocol.js";
import type { Egg, Roll } from "./breeding.js";
import { SPECIES, rules, type Species } from "./catalog.js";
import { fighter } from "./combat.js";
import { housing, type Resource } from "./creatures.js";
import { grant } from "./economy.js";
import { drawIVs } from "./individualValues.js";
import { drawAffinities } from "./affinities.js";
import type { Player } from "./game.js";
import { exploration as cfg } from "./config/exploration.config.js";
import { biomes } from "./config/exploration-biomes.config.js";
import { enemies } from "./config/exploration-enemies.config.js";
import { traps } from "./config/exploration-traps.config.js";
import { events } from "./config/exploration-events.config.js";
import {
	rewards,
	eggWeights,
	chestWeights,
	chestNames,
} from "./config/exploration-rewards.config.js";

type Order = Extract<Action, { type: "field" }>;
type Bag = {
	materials: Partial<Record<Resource, number>>;
	eggs: Rarity[];
	seals: number;
};
const empty = (): Bag => ({ materials: {}, eggs: [], seals: 0 });
type Body = {
	pos: number;
	hp: number;
	maxHp: number;
	poison: number;
	stuck: number;
};
type Unit = Body &
	ReturnType<typeof fighter> & {
		species: Species;
		path: number[];
		trail?: number[];
		target: string;
		cooldown: number;
		shield: number;
	};
type Enemy = Body & { id: string; kind: number; alert: number; home: number };
type Run = {
	id: string;
	level: number;
	post: number;
	size: number;
	biome: number;
	camp: number;
	tiles: string;
	seen: number[];
	party: Unit[];
	foes: Enemy[];
	hazards: Record<number, number>;
	finds: Record<number, number>;
	chest: number;
	tier: number;
	mimic: boolean;
	opened: boolean;
	awakened: boolean;
	bag: Bag;
	mode: NonNullable<Order["mode"]>;
	last: number;
	tick: number;
	log: string[];
	potion: number;
	rain: number;
	fog: number;
	ally: boolean;
	dig: number;
};
export function initialAdventure() {
	return {
		day: -1,
		used: 0,
		run: null as Run | null,
		injuries: {} as Record<string, number>,
		pending: empty(),
		receipt: null as null | { id: string; seals: number; summary: string },
	};
}
const day = (now: number) => Math.floor((now - 10800000) / 86400000);
export function unavailable(p: Player, id: string, now: number) {
	return (
		p.adventure.run?.party.some((u) => u.id === id) ||
		p.adventure.injuries[id] > now
	);
}
function pick(weights: number[], roll: Roll) {
	let n = roll(10000);
	for (const [i, w] of weights.entries()) {
		n -= Math.round(w * 100);
		if (n < 0) return i;
	}
	throw Error("Pesos de exploração incompletos");
}
const distance = (a: number, b: number, s: number) =>
	Math.abs((a % s) - (b % s)) + Math.abs(Math.floor(a / s) - Math.floor(b / s));
function adjacent(pos: number, s: number) {
	return [pos + 1, pos + s, pos - 1, pos - s].filter(
		(n) => n >= 0 && n < s * s && distance(pos, n, s) === 1,
	);
}
// Busca em largura também determina a distância real ao acampamento.
function search(
	tiles: string,
	s: number,
	start: number,
	end = -1,
	known?: Set<number>,
) {
	const queue = [start],
		parent = new Map([[start, start]]);
	for (let i = 0; i < queue.length && !parent.has(end); i++) {
		for (const n of adjacent(queue[i], s)) {
			if (tiles[n] !== "." || parent.has(n) || (known && !known.has(n)))
				continue;
			parent.set(n, queue[i]);
			queue.push(n);
		}
	}
	const path: number[] = [];
	if (parent.has(end))
		for (let n = end; n !== start; n = parent.get(n) ?? start) path.push(n);
	return { queue, path: path.reverse() };
}
function enemy(kind: number, pos: number, level: number): Enemy {
	const hp =
		(kind === 10 ? 30 : kind === 9 ? 23 : kind === 2 ? 18 : 10) +
		level * (kind >= 9 ? 5 : 2);
	return {
		id: randomUUID(),
		kind,
		pos,
		home: pos,
		hp,
		maxHp: hp,
		alert: 0,
		stuck: 0,
		poison: 0,
	};
}
function create(
	p: Player,
	ids: string[],
	post: number,
	now: number,
	roll: Roll,
): Run {
	const level = Math.min(10, p.level),
		size = cfg.sizes[level - 1],
		camp = size + 1;
	const grid: string[] = Array.from({ length: size * size }, () =>
		roll(100) < 26 ? (roll(3) ? "#" : "^") : ".",
	);
	// O rio tem vaus e a trilha garantida pode abrir outras passagens.
	let river = Math.floor(size / 2);
	for (let y = 0; y < size; y++) {
		if (y % 7 !== 3) grid[y * size + river] = "~";
		river = Math.min(size - 4, Math.max(4, river + roll(3) - 1));
	}
	// Duas saídas garantidas, ligadas a uma trilha sinuosa até o extremo oposto.
	let at = camp;
	grid[at] = grid[at + 1] = grid[at + size] = ".";
	while (at < size * size - size - 2) {
		at +=
			at % size === size - 2
				? size
				: Math.floor(at / size) === size - 2 || roll(2)
					? 1
					: size;
		grid[at] = ".";
	}
	const { queue } = search(grid.join(""), size, camp);
	const connected = new Set(queue);
	const shortcuts = grid.flatMap((tile, i) =>
		tile === "#" &&
		adjacent(i, size).filter((n) => connected.has(n)).length >= 2
			? [i]
			: [],
	);
	for (let i = 0; i < level + 1 && shortcuts.length; i++)
		grid[shortcuts.splice(roll(shortcuts.length), 1)[0]] = "*";
	const tiles = grid.join("");
	const chest = queue.pop();
	if (chest === undefined) throw Error("Trilha sem baú");
	const free = queue.filter((n) => distance(n, camp, size) > 4);
	function take() {
		return free.splice(roll(free.length), 1)[0];
	}
	const [low, high] = cfg.enemies[level - 1];
	const count = low + roll(high - low + 1);
	const foes: Enemy[] = [],
		hazards: Run["hazards"] = {},
		finds: Run["finds"] = {};
	for (let i = 0; i < count && free.length > 3; i++)
		foes.push(enemy(roll(10), take(), level));
	for (let i = 0; i < level + 4 && free.length > 2; i++)
		hazards[take()] = roll(traps.length);
	for (let i = 0; i < level + 3 + (post >= 5 ? 4 : 0) && free.length; i++)
		finds[take()] = roll(events.length);
	if (free.length) finds[take()] = 0;
	const tier = pick(chestWeights, roll);
	const run: Run = {
		id: randomUUID(),
		level,
		post,
		size,
		camp,
		tiles,
		chest,
		seen: [],
		hazards,
		finds,
		foes,
		biome: roll(100) < 10 ? 5 + roll(2) : roll(5),
		tier: tier === 4 ? roll(4) : tier,
		mimic: tier === 4,
		opened: false,
		awakened: false,
		bag: empty(),
		mode: "defensive",
		last: now,
		tick: 0,
		log: ["Encontre o baú. Volte ao acampamento para guardar os achados."],
		potion: post >= 4 ? 1 : 0,
		rain: 0,
		fog: 0,
		ally: false,
		dig: 0,
		party: ids.map((id) => {
			const c = p.creatures.find((c) => c.id === id);
			if (!c) throw Error("Equipe inválida");
			delete c.destination;
			delete c.trail;
			c.activity = "idle";
			return {
				...fighter(c),
				species: c.species,
				pos: camp,
				path: [],
				target: "",
				cooldown: 0,
				shield: 0,
				poison: 0,
				stuck: 0,
			};
		}),
	};
	reveal(run);
	return run;
}
function vision(r: Run) {
	const visible = new Set<number>(),
		radius = cfg.vision + Number(r.post >= 3) - (r.fog ? 2 : 0);
	for (const u of r.party)
		if (u.hp > 0) {
			for (let y = -radius; y <= radius; y++)
				for (let x = -radius; x <= radius; x++) {
					const n = u.pos + y * r.size + x;
					if (
						n >= 0 &&
						n < r.tiles.length &&
						distance(u.pos, n, r.size) <= radius
					)
						visible.add(n);
				}
		}
	return visible;
}
function reveal(r: Run) {
	r.seen = [...new Set([...r.seen, ...vision(r)])];
	for (const u of r.party)
		if (u.hp) {
			for (const n of adjacent(u.pos, r.size)) {
				if (r.tiles[n] !== "*") continue;
				r.tiles = `${r.tiles.slice(0, n)}.${r.tiles.slice(n + 1)}`;
				note(r, "Passagem descoberta entre as árvores.");
			}
		}
}
function note(r: Run, text: string) {
	r.log.unshift(text);
	r.log.length = Math.min(4, r.log.length);
}
function amount(b: Bag) {
	return Object.values(b.materials).reduce((a, v) => a + v, 0);
}
function limit(r: Run) {
	return (r.post >= 2 ? 100 : 60) + r.level * 20;
}
function material(r: Run, k: Resource, n: number) {
	// A recompensa principal tem lugar reservado mesmo com a mochila cheia.
	const qty = Math.min(n, Math.max(0, limit(r) - amount(r.bag)));
	r.bag.materials[k] = (r.bag.materials[k] ?? 0) + qty;
	note(r, qty ? `+${qty} ${k}` : "Mochila cheia.");
}
function award(r: Run, roll: Roll) {
	const bonus = biomes[r.biome][1];
	const tier = r.mimic ? 4 : r.tier;
	const weights = [...rewards[r.level - 1]];
	const extra = tier * 3;
	weights[0] -= extra;
	weights[1] += tier * 2;
	weights[2] += tier;
	if (bonus === "egg" || bonus === "seal") {
		weights[0] -= 5;
		weights[bonus === "egg" ? 1 : 2] += 5;
	}
	const type = pick(weights, roll);
	r.opened = true;
	if (type === 0) {
		const key = bonus === "egg" || bonus === "seal" ? "cristal" : bonus;
		const qty = (key === "cristal" ? 2 : 10) * (tier + 1 + r.level);
		r.bag.materials[key] = (r.bag.materials[key] ?? 0) + qty;
		note(r, `Baú · +${qty} ${key}`);
	} else if (type === 1) {
		const rarity = rarities[pick(eggWeights[r.level - 1], roll)];
		r.bag.eggs.push(rarity);
		note(r, `Ovo · ${rarity}`);
	} else {
		r.bag.seals = 1 + Math.floor((tier + r.level) / 5);
		note(r, `Selos +${r.bag.seals}`);
	}
}
function unpack(p: Player, now: number, roll: Roll) {
	const bag = p.adventure.pending;
	for (const key of Object.keys(bag.materials) as Resource[]) {
		const n = bag.materials[key] ?? 0;
		const left = n - grant(p, { [key]: n });
		if (left) bag.materials[key] = left;
		else delete bag.materials[key];
	}
	while (
		bag.eggs.length &&
		p.creatures.length + p.eggs.length + p.nests.length < housing(p.buildings)
	) {
		const rarity = bag.eggs.shift();
		if (!rarity) break;
		const pool = (Object.keys(SPECIES) as Species[]).filter(
			(s) => SPECIES[s].rarity === rarity,
		);
		const species = pool[roll(pool.length)];
		const egg: Egg = {
			explored: true,
			id: randomUUID(),
			species,
			rarity,
			genes: [...SPECIES[species].genes],
			version: rules.version,
			createdAt: now,
			readyAt: null,
			parents: [],
			mutations: [],
			cost: {},
			commandId: p.nextCommand,
			ivs: drawIVs(roll),
			...drawAffinities(rarity, roll),
		};
		p.eggs.push(egg);
	}
}
function finish(
	p: Player,
	r: Run,
	now: number,
	outcome: "exit" | "defeat" | "abandon",
	roll: Roll,
) {
	const a = p.adventure,
		ratio = outcome === "exit" ? 1 : outcome === "defeat" ? 0.25 : 0.5;
	const loot: string[] = [];
	for (const k of Object.keys(r.bag.materials) as Resource[]) {
		const qty = Math.floor((r.bag.materials[k] ?? 0) * ratio);
		if (qty) {
			a.pending.materials[k] = (a.pending.materials[k] ?? 0) + qty;
			loot.push(`${qty} ${k}`);
		}
	}
	const seals = ratio === 1 ? r.bag.seals : 0;
	if (ratio === 1) {
		a.pending.eggs.push(...r.bag.eggs);
		for (const rarity of r.bag.eggs) loot.push(`ovo ${rarity}`);
		p.exchange.seals += seals;
		if (seals) loot.push(`${seals} selo(s)`);
	}
	for (const u of r.party) if (!u.hp) a.injuries[u.id] = now + cfg.injuryMs;
	const summary =
		{ exit: "Retorno", defeat: "Derrota", abandon: "Abandono" }[outcome] +
		" · " +
		(loot.join(", ") || "sem prêmios");
	a.receipt = { id: r.id, seals, summary };
	a.run = null;
	if (outcome === "exit") unpack(p, now, roll);
	return { message: summary };
}
function hurt(b: Body, n: number) {
	b.hp = Math.max(0, b.hp - n);
}
function heal(b: Body, n: number) {
	if (b.hp) b.hp = Math.min(b.maxHp, b.hp + n);
}
function trap(r: Run, b: Body) {
	const t = r.hazards[b.pos];
	if (t === undefined) return;
	delete r.hazards[b.pos];
	note(r, `${traps[t]} · ${"species" in b ? b.species : "inimigo"}`);
	switch (t) {
		case 1:
		case 3:
			b.stuck = 2;
			break;
		case 2:
			b.poison = 4;
			break;
		case 4:
			b.stuck = 2;
			hurt(b, 3);
			break;
		case 5:
			r.foes.push(enemy(0, b.pos, r.level));
			break;
		case 6:
			if ("species" in b) r.fog = 6;
			else b.stuck = 4;
			break;
		default:
			hurt(b, 4 + r.level);
	}
}
function event(r: Run, u: Unit, roll: Roll) {
	const k = r.finds[u.pos];
	if (k === undefined) return;
	delete r.finds[u.pos];
	note(r, events[k][0]);
	switch (k) {
		case 0:
			for (const m of r.party) heal(m, 18);
			break;
		case 1:
			if (roll(2)) heal(u, 10);
			else u.poison = 3;
			break;
		case 2:
			if (roll(100) < 15)
				r.bag.eggs.push(rarities[pick(eggWeights[r.level - 1], roll)]);
			else note(r, "Casca vazia");
			break;
		case 3:
			if ((r.bag.materials.madeira ?? 0) >= 5) {
				r.bag.materials.madeira = (r.bag.materials.madeira ?? 0) - 5;
				r.potion++;
				note(r, "5 madeira por uma poção");
			} else material(r, "madeira", 5);
			break;
		case 4:
			r.ally = true;
			note(r, "Aliado · +2 de dano");
			break;
		case 5:
			if (roll(2)) material(r, "cristal", 3 + r.level);
			else hurt(u, 5);
			break;
		case 6:
			material(r, "polen", 8 + r.level);
			break;
		case 7: {
			const known = search(r.tiles, r.size, u.pos, -1, new Set(r.seen)).queue;
			u.pos = known[roll(known.length)];
			u.path = [];
			trap(r, u);
			break;
		}
		case 8:
			r.rain = 12;
			break;
		case 9:
			u.stuck = 3;
			r.dig = 3;
			break;
	}
}
function status(b: Body) {
	if (b.poison) {
		b.poison--;
		hurt(b, 1);
	}
	if (b.stuck) {
		b.stuck--;
		return false;
	}
	return b.hp > 0;
}
function near<T extends Body>(b: Body, items: T[], s: number) {
	return items
		.filter((i) => i.hp)
		.sort((a, c) => distance(b.pos, a.pos, s) - distance(b.pos, c.pos, s))[0];
}
function visibleFoes(r: Run, visible: Set<number>) {
	return r.foes.filter(
		(f) =>
			f.hp &&
			visible.has(f.pos) &&
			((f.kind !== 8 && f.kind !== 1) ||
				f.alert ||
				r.party.some((u) => u.hp && distance(u.pos, f.pos, r.size) <= 2)),
	);
}
function moveEnemy(r: Run, e: Enemy, roll: Roll) {
	if (!status(e)) return;
	const u = near(e, r.party, r.size);
	if (!u) return;
	const d = distance(e.pos, u.pos, r.size);
	if (d <= ([1, 8].includes(e.kind) ? 2 : 3)) e.alert = 6;
	else if (e.alert) e.alert--;
	if (d <= 1) {
		const damage =
			3 +
			Math.floor(r.level * 0.8) +
			(e.kind >= 9 ? 3 : 0) +
			(e.kind === 6 && roll(4) === 0 ? 4 : 0);
		if (roll(100) >= u.dodge && !u.shield) {
			hurt(u, Math.max(1, damage - u.armor));
			if (e.kind === 3) u.poison = 3;
			if (e.kind === 1 && r.tick % 3 === 0) u.stuck = 1;
			if (!u.hp) note(r, `${u.species} caiu em combate.`);
		}
		if (e.kind === 0)
			for (const other of r.foes)
				if (other.kind === 0 && distance(e.pos, other.pos, r.size) < 6)
					other.alert = 6;
		if (e.kind !== 5) return;
	}
	if ((e.kind === 2 || e.kind === 7 || r.rain) && r.tick % 2) return;
	if (!e.alert && (r.tick % 3 || e.kind >= 8 || e.kind === 1)) return;
	const options = adjacent(e.pos, r.size).filter(
		(n) => r.tiles[n] === "." && n !== r.camp,
	);
	if (!options.length) return;
	let dest: number | undefined;
	if (e.kind === 5 && d <= 1)
		dest = options.find((n) => distance(n, u.pos, r.size) > d);
	else if (e.alert) {
		const path = search(r.tiles, r.size, e.pos, u.pos).path;
		dest = path[e.kind === 4 && path.length >= 3 ? 1 : 0];
	} else dest = options[roll(options.length)];
	if (dest !== undefined && dest !== r.camp) {
		e.pos = dest;
		trap(r, e);
	}
}
export function advanceAdventure(
	p: Player,
	now: number,
	roll: Roll = randomInt,
) {
	const r = p.adventure.run;
	if (!r || now - r.last < cfg.tickMs) return;
	// Sem simulação de batalhas acumuladas durante a desconexão.
	r.last = now - ((now - r.last) % cfg.tickMs);
	r.tick++;
	if (r.rain) r.rain--;
	if (r.fog) r.fog--;
	if (r.dig && !--r.dig) material(r, "pedra", 15 + r.level);
	const seen = new Set(r.seen);
	const targets = visibleFoes(r, vision(r));
	for (const u of r.party) {
		u.trail = [u.pos];
		if (u.cooldown) u.cooldown--;
		if (u.shield) u.shield--;
		if (!status(u)) continue;
		const priority = targets.find((f) => f.id === u.target && f.hp);
		if (!priority) u.target = "";
		let foe = priority ?? near(u, targets, r.size);
		const pursuing = priority || (r.mode === "aggressive" && !u.path.length);
		if (foe && pursuing)
			u.path = search(r.tiles, r.size, u.pos, foe.pos, seen).path.slice(0, -1);
		const steps = r.rain ? 1 : cfg.stepsPerTick;
		for (let step = 0; step < steps && u.path.length; step++) {
			const next = u.path[0];
			if (r.foes.some((e) => e.hp && e.pos === next)) {
				u.path = [];
				break;
			}
			u.path.shift();
			u.pos = next;
			u.trail.push(next);
			const encounter =
				r.hazards[next] !== undefined || r.finds[next] !== undefined;
			trap(r, u);
			if (u.hp) event(r, u, roll);
			if (next !== u.pos) u.trail = [u.pos];
			if (!u.hp || u.stuck || encounter) break;
			if (step + 1 < steps && u.path.length) reveal(r);
		}
		foe = priority ?? near(u, visibleFoes(r, vision(r)), r.size);
		if (!foe?.hp || !u.hp || distance(u.pos, foe.pos, r.size) > 1) continue;
		if (
			!priority &&
			(r.mode === "manual" || (r.mode === "careful" && u.path.length))
		)
			continue;
		const hit = Math.max(
			1,
			u.attack + (r.ally ? 2 : 0) - (foe.kind === 2 ? 3 : 0),
		);
		hurt(foe, hit * (roll(100) < u.critical ? 2 : 1));
		foe.alert = 5;
	}
	for (const e of [...r.foes]) if (e.hp) moveEnemy(r, e, roll);
	for (const e of r.foes)
		if (!e.hp) {
			if (e.kind === 10 && !r.opened) award(r, roll);
			else material(r, "madeira", 2 + r.level);
			note(r, `${enemies[e.kind][0]} derrotado.`);
		}
	r.foes = r.foes.filter((e) => e.hp);
	if (r.party.every((u) => !u.hp)) finish(p, r, now, "defeat", roll);
	else reveal(r);
}
export function adventureAction(
	p: Player,
	action: Order | Extract<Action, { type: "explore" | "unpack" }>,
	now: number,
	roll: Roll,
) {
	const a = p.adventure,
		r = a.run;
	if (action.type === "unpack") {
		if (!a.pending.eggs.length && !amount(a.pending)) return;
		unpack(p, now, roll);
		return {
			message:
				amount(a.pending) || a.pending.eggs.length
					? "Libere espaço no depósito ou nas casas."
					: "Prêmios guardados.",
		};
	}
	if (action.type === "explore") {
		const ids = action.team,
			post = p.buildings.find((b) => b.type === "posto");
		if (
			!post ||
			r ||
			!ids.length ||
			ids.length > 3 ||
			new Set(ids).size !== ids.length ||
			ids.some(
				(id) =>
					unavailable(p, id, now) ||
					!p.creatures.some(
						(c) =>
							c.id === id &&
							c.role === "guerreiro" &&
							c.activity !== "nesting" &&
							c.activity !== "resting" &&
							!c.cargo,
					),
			)
		)
			return;
		const used = day(now) === a.day ? a.used : 0;
		if (used >= cfg.daily) return;
		a.run = create(p, ids, post.level, now, roll);
		a.day = day(now);
		a.used = used + 1;
		return { message: "Exploração iniciada." };
	}
	if (!r || action.run !== r.id) return;
	const units = r.party.filter(
		(u) => u.hp && (!action.unit || u.id === action.unit),
	);
	if (!units.length) return;
	const at = action.at;
	switch (action.order) {
		case "exit":
			if (r.party.some((u) => u.hp && u.pos !== r.camp)) return;
			return finish(p, r, now, "exit", roll);
		case "abandon":
			return finish(p, r, now, "abandon", roll);
		case "mode":
			if (!action.mode) return;
			r.mode = action.mode;
			for (const u of r.party) u.target = "";
			break;
		case "move":
		case "camp": {
			const n = action.order === "camp" ? r.camp : at;
			if (n === undefined || !r.seen.includes(n) || r.tiles[n] !== ".") return;
			const known = new Set(r.seen);
			const paths = units.map(
				(u) => search(r.tiles, r.size, u.pos, n, known).path,
			);
			if (paths.some((path, i) => !path.length && units[i].pos !== n)) return;
			units.forEach((u, i) => {
				u.path = paths[i];
				u.target = "";
			});
			break;
		}
		case "target": {
			const target = visibleFoes(r, vision(r)).find((e) => e.pos === at);
			if (!target) return;
			for (const u of units) {
				u.target = target.id;
				u.path = [];
			}
			break;
		}
		case "skill": {
			const targets = visibleFoes(r, vision(r));
			let cast = false;
			for (const u of units)
				if (!u.cooldown) {
					if (u.skill === "strike") {
						const e = near(u, targets, r.size);
						if (!e || distance(u.pos, e.pos, r.size) > 2) continue;
						hurt(e, u.attack * 2);
					} else if (u.skill === "shell") u.shield = 5;
					else for (const m of r.party) heal(m, 10);
					u.cooldown = cfg.cooldown;
					cast = true;
				}
			if (!cast) return;
			note(r, "Habilidade ativada.");
			break;
		}
		case "potion":
			if (!r.potion) return;
			r.potion--;
			for (const u of units) heal(u, 15);
			break;
		case "loot":
			if (
				r.opened ||
				r.awakened ||
				!units.some((u) => distance(u.pos, r.chest, r.size) <= 1)
			)
				return;
			if (r.mimic) {
				r.awakened = true;
				r.foes.push(enemy(10, r.chest, r.level));
				note(r, "Mímico! Derrote-o para receber o prêmio.");
			} else award(r, roll);
			break;
	}
	return { message: undefined };
}
export function adventureView(p: Player, now = Date.now()) {
	const { run: r, day: d, used, injuries, pending, receipt } = p.adventure;
	const base = {
		remaining: cfg.daily - (day(now) === d ? used : 0),
		injuries,
		pending,
		receipt,
	};
	if (!r) return { ...base, run: null };
	const visible = vision(r);
	const known = new Set(r.seen);
	return {
		...base,
		run: {
			id: r.id,
			tick: r.tick,
			tickMs: cfg.tickMs,
			size: r.size,
			level: r.level,
			biome: biomes[r.biome],
			camp: r.camp,
			tiles: Array.from(r.tiles, (t, i) =>
				known.has(i) ? (t === "*" ? "#" : t) : "?",
			).join(""),
			visible: [...visible],
			party: r.party,
			bag: r.bag,
			limit: limit(r),
			mode: r.mode,
			log: r.log,
			rain: r.rain,
			fog: r.fog,
			potion: r.potion,
			opened: r.opened,
			chest:
				known.has(r.chest) && !r.awakened && !r.opened
					? {
							pos: r.chest,
							name: chestNames[r.tier],
							twitch: r.mimic && r.tick % 9 === 5,
						}
					: null,
			foes: visibleFoes(r, visible).map(({ id, pos, hp, maxHp, kind }) => ({
				id,
				pos,
				hp,
				maxHp,
				label: enemies[kind],
			})),
			finds: Object.entries(r.finds)
				.filter(([n]) => visible.has(+n))
				.map(([n, k]) => ({ pos: +n, label: events[k] })),
			clues: Object.keys(r.hazards)
				.map(Number)
				.filter((n) =>
					r.party.some((u) => u.hp && distance(n, u.pos, r.size) <= 2),
				),
		},
	};
}
