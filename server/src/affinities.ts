import type { Rarity } from "../../shared/src/protocol.js";
import type { Roll } from "./breeding.js";
import type { Resource, Creature } from "./creatures.js";
import { affinityBonusPercent, affinityChances } from "./config/affinities.config.js";

const materials: Resource[] = ["madeira", "pedra", "agua", "polen", "cristal"];

export function legacyAffinities(element: string) {
	return materials.filter((r) => r === element);
}

export function drawAffinities(rarity: Rarity, roll: Roll, parents: Creature[] = [],
	inheritPercent = affinityChances[rarity].inherit) {
	const chances = affinityChances[rarity];
	const inherited = new Set<Resource>();
	const candidates = parents.flatMap((p) => p.affinities);
	for (const material of candidates) {
		if (roll(100) < inheritPercent) inherited.add(material);
	}
	const choices = materials.filter((r) => !candidates.includes(r));
	const affinityMutation = choices.length && roll(100) < chances.mutation
		? choices[roll(choices.length)]
		: undefined;
	if (affinityMutation) inherited.add(affinityMutation);
	return { affinities: [...inherited], affinityMutation };
}

export function boostedLoad(base: number) {
	return base + Math.ceil((base * affinityBonusPercent) / 100);
}

export function affinityLoad(c: Creature, resource: Resource, base: number) {
	return c.affinities.includes(resource)
		? boostedLoad(base)
		: base;
}
