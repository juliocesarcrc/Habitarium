import type { Distribution } from "./catalog.js";
import { randomInt, randomUUID } from "node:crypto";
import { alleles, rules, type Genome, type Species } from "./catalog.js";
import { individual, type Creature } from "./creatures.js";
import type { Player } from "./game.js";
import { navigation } from "./navigation.js";

export type Roll = (limit: number) => number;
export type Egg = {
	id: string;
	version: number;
	cost: Record<string, number>;
	role: Creature["role"];
	parents: [string, string];
	createdAt: number;
	readyAt: number;
	species: Species;
	genes: Genome;
	mutations: number[];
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
export function egg(
	a: Creature,
	b: Creature,
	now: number,
	commandId: number,
	roll: Roll = randomInt,
): Egg {
	return {
		id: randomUUID(),
		version: rules.version,
		cost: { ...rules.eggCost },
		role: rules.newbornRole,
		parents: [a.id, b.id],
		createdAt: now,
		readyAt: now + rules.incubationMs,
		species: roll(rules.scale) < rules.firstSpecies ? a.species : b.species,
		...inherit(a, b, roll),
		commandId,
	};
}
export function hatch(p: Player, now: number) {
	if (!p.eggs.some((e) => e.readyAt <= now)) return;
	const position = navigation(p).spawn(rules.spawn);
	if (!position) return;
	p.eggs = p.eggs.filter((e) => {
		if (e.readyAt > now) return true;
		p.creatures.push({
			...individual(
				e.species,
				e.role ?? rules.newbornRole,
				p.creatures.length,
				e.id,
			),
			genes: e.genes,
			origin: {
				method: "breed",
				version: e.version,
				parents: e.parents,
				cost: e.cost,
				mutations: e.mutations,
				commandId: e.commandId,
				createdAt: e.createdAt,
				bornAt: e.readyAt,
			},
			position,
		});
		return false;
	});
}

export function drawSpecies(
	distribution: Distribution,
	roll: Roll = randomInt,
): Species {
	let ticket = roll(rules.scale);
	for (const [species, weight] of Object.entries(distribution)) {
		if (ticket < weight) return species as Species;
		ticket -= weight;
	}
	throw Error("Invalid distribution");
}
