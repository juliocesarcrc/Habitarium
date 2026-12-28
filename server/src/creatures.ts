import { fixedRoles, population } from "./reproduction.config.js";
import { SPECIES, type Genome, type Species } from "./catalog.js";
import { randomUUID } from "node:crypto";

export const traits = {
	lumifox: { speed: 2, load: 6, energy: 12 },
	mossling: { speed: 1, load: 8, energy: 16 },
	aquafin: { speed: 2, load: 5, energy: 14 },
	embercub: { speed: 2, load: 7, energy: 14 },
	crystowl: { speed: 2, load: 8, energy: 16 },
	starwhisp: { speed: 3, load: 10, energy: 20 },
};

export type Role = "trabalhador" | "reprodutor" | "guerreiro";
type Resource = "madeira" | "pedra" | "agua" | "polen" | "cristal";
type Activity =
	| "nesting"
	| "mining"
	| "depleted"
	| "idle"
	| "walking"
	| "carrying"
	| "gathering"
	| "unloading"
	| "blocked"
	| "resting"
	| "full";
export type Creature = {
	id: string;
	species: Species;
	genes: Genome;
	origin?: {
		method: "breed" | "fuse";
		version: number;
		parents: [string, string];
		cost: Record<string, number>;
		mutations: number[];
		commandId: number;
		createdAt: number;
		bornAt: number;
	};
	role: Role;
	level: number;
	position: { x: number; y: number };
	destination?: { x: number; y: number };
	trail?: { x: number; y: number }[];
	travelCost?: number;
	miningTicks?: number;
	task: Resource | null;
	energy: number;
	activity: Activity;
	cargo: { resource: Resource; amount: number } | null;
};

export function individual(
	species: Species,
	index: number,
	id: string = randomUUID(),
): Creature {
	const role = fixedRoles[species];
	const worker = role === "trabalhador";
	return {
		id,
		species,
		genes: [...SPECIES[species].genes],
		role,
		level: 1,
		position: [
			{ x: 5, y: 6 },
			{ x: 7, y: 6 },
			{ x: 6, y: 7 },
			{ x: 6, y: 5 },
		][index % 4],
		task: worker ? (index % 2 ? "pedra" : "madeira") : null,
		energy: traits[species].energy,
		activity: worker ? "walking" : "idle",
		cargo: null,
	};
}

// Upgrade v0.4 individuals in place without changing their identities or levels.
export function restoreCreatures(creatures: Creature[]) {
	let changed = false;
	for (const [index, c] of creatures.entries()) {
		if (c.role !== fixedRoles[c.species]) {
			c.role = fixedRoles[c.species];
			c.task = null;
			delete c.miningTicks;
			if (c.activity !== "nesting") c.activity = c.cargo ? "carrying" : "idle";
			changed = true;
		}
		if (c.position && c.genes) continue;
		creatures[index] = { ...individual(c.species, index, c.id), ...c };
		changed = true;
	}
	return changed;
}

export function housing(
	buildings: ReadonlyArray<{ type: string; level: number }>,
) {
	return buildings.reduce(
		(capacity, b) =>
			capacity + (b.type === "casa" ? population.perHouseLevel * b.level : 0),
		population.base,
	);
}
