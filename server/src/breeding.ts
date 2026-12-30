import { drawIVs, type IVs } from "./individualValues.js";
import { drawAffinities, legacyAffinities } from "./affinities.js";
import { randomInt, randomUUID } from "node:crypto";
import { rarities, type Rarity } from "../../shared/src/protocol.js";
import {
	SPECIES,
	alleles,
	rules,
	type Genome,
	type Species,
} from "./catalog.js";
import { individual, type Creature } from "./creatures.js";
import type { Player } from "./game.js";
import { navigation } from "./navigation.js";

export type Roll = (limit: number) => number;
export type Egg = {
	id: string;
	version: number;
	cost: Record<string, number>;
	role?: Creature["role"];
	incubator?: Site;
	parents: [string, string] | [];
	createdAt: number;
	readyAt: number | null;
	species: Species;
	rarity?: Rarity;
	genes: Genome;
	ivs?: IVs;
	mutations: number[];
	affinities?: Creature["affinities"];
	affinityMutation?: Creature["affinities"][number];
	commandId: number;
};
export function inherit(a: Creature, b: Creature, roll: Roll) {
	const mutations: number[] = [];
	function gene(index: number) {
		const source = roll(rules.scale) < rules.inheritFirst ? a : b;
		const initial = source.genes[index];
		if (roll(rules.scale) >= rules.mutation) return initial;
		const choices = alleles[index].filter((value) => value !== initial);
		mutations.push(index);
		return choices[roll(choices.length)];
	}
	const genes: Genome = [gene(0), gene(1)];
	return { genes, mutations };
}
const pools = rarities.map((rarity) =>
	(Object.keys(SPECIES) as Species[]).filter(
		(id) => SPECIES[id].rarity === rarity,
	),
);
export function fusionSpecies(a: Species, b: Species, roll: Roll = randomInt): Species {
	const score = rarities.indexOf(SPECIES[a].rarity) + rarities.indexOf(SPECIES[b].rarity);
	const weights = rules.fusionWeights[score];
	let ticket = roll(rules.scale);
	for (const [index, rarity] of rarities.entries()) {
		ticket -= weights[rarity];
		if (ticket < 0) {
			const pool = pools[index];
			return pool[roll(pool.length)];
		}
	}
	throw Error("Sorteio de fusão fora da faixa.");
}

export function eggSpecies(a: Species, b: Species, roll: Roll): Species {
	const first = SPECIES[a].rarity,
		second = SPECIES[b].rarity;
	const weights =
		rules.eggWeights[rarities.indexOf(first) + rarities.indexOf(second)];
	let ticket = roll(rules.eggScale);
	for (const rarity of rarities) {
		ticket -= weights[rarity];
		if (ticket >= 0) continue;
		if (rarity !== "Comum") {
			const pool = pools[rarities.indexOf(rarity)];
			return pool[roll(pool.length)];
		}
		if (first === "Comum" && second === "Comum")
			return roll(rules.scale) < rules.firstSpecies ? a : b;
		if (first === "Comum") return a;
		if (second === "Comum") return b;
		return pools[0][roll(pools[0].length)];
	}
	throw Error("Sorteio de ovo fora da faixa.");
}
export function egg(
	a: Creature,
	b: Creature,
	now: number,
	commandId: number,
	roll: Roll = randomInt,
): Egg {
	const species = eggSpecies(a.species, b.species, roll);
	const rarity = SPECIES[species].rarity;
	return {
		id: randomUUID(),
		version: rules.version,
		cost: { ...rules.eggCost },

		parents: [a.id, b.id],
		createdAt: now,
		readyAt: null,
		species,
		rarity,
		...inherit(a, b, roll),
		...drawAffinities(rarity, roll, [a, b]),
		ivs: drawIVs(roll, [a, b]),
		commandId,
	};
}
export function eggRarity(e: Egg) {
	return e.rarity ?? SPECIES[e.species].rarity;
}
export type Site = { x: number; y: number };
export type NestJob = Site & {
	breeders: string[];
	startedAt: number;
	finishesAt: number;
	egg: Egg;
};
export function sameSite(a: Site, b: Site) {
	return a.x === b.x && a.y === b.y;
}
export function occupied(p: Player, site: Site) {
	return (
		p.nests.some((n) => sameSite(n, site)) ||
		p.eggs.some((e) => e.incubator && sameSite(e.incubator, site))
	);
}
export function generationMs(a: Species, b: Species, level: number) {
	const seconds =
		(rules.generationSeconds[SPECIES[a].rarity] +
			rules.generationSeconds[SPECIES[b].rarity]) /
		2;
	return Math.ceil(seconds * (100 - rules.nestDiscountPercent[level - 1]) * 10);
}
export function finishNests(p: Player, now: number) {
	if (!p.nests.some((job) => job.finishesAt <= now)) return;
	const nav = navigation(p);
	p.nests = p.nests.filter((job) => {
		if (job.finishesAt > now) return true;
		for (const c of p.creatures) {
			if (!job.breeders.includes(c.id)) continue;
			c.activity = "idle";
			c.position = nav.spawn({ x: job.x, y: job.y }) ?? c.position;
		}
		p.eggs.push(job.egg);
		return false;
	});
}
export function hatch(p: Player, now: number) {
	if (!p.eggs.some((e) => e.readyAt !== null && e.readyAt <= now)) return;
	const position = navigation(p).spawn(rules.spawn);
	if (!position) return;
	p.eggs = p.eggs.filter((e) => {
		if (e.readyAt === null || e.readyAt > now) return true;
		p.creatures.push({
			...individual(e.species, p.creatures.length, e.id, e.genes,
				e.affinities ?? legacyAffinities(e.genes[0]), e.ivs),
			origin: {
				method: e.parents.length ? "breed" : "admin",
				version: e.version,
				parents: e.parents,
				cost: e.cost,
				mutations: e.mutations,
			affinityMutation: e.affinityMutation,
				commandId: e.commandId,
				createdAt: e.createdAt,
				bornAt: e.readyAt,
			},
			position,
		});
		return false;
	});
}
