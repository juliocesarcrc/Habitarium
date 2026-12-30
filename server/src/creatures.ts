import type { IVs } from "./individualValues.js";
import { legacyAffinities } from "./affinities.js";
import { fixedRoles, population } from "./config/reproduction.config.js";
import { baseEnergy, energyBonus } from "./config/energy.config.js";
import { SPECIES, type Genome, type Species } from "./catalog.js";
import { randomUUID } from "node:crypto";

export const traits = {
	cargol: { speed: 2, load: 6 },
	bronzim: { speed: 2, load: 6 },
	brotim: { speed: 2, load: 6 },
	folina: { speed: 2, load: 6 },
	trevol: { speed: 2, load: 6 },
	azurim: { speed: 2, load: 6 },
	zafiro: { speed: 2, load: 6 },
	folhacero: { speed: 2, load: 6 },
	marol: { speed: 2, load: 6 },
	bjorn: { speed: 2, load: 6 },
	violeta: { speed: 2, load: 6 },
	noctis: { speed: 2, load: 6 },
	nebul: { speed: 2, load: 6 },
	solario: { speed: 2, load: 6 },
	aurora: { speed: 2, load: 6 },
	aureol: { speed: 2, load: 6 },
	lumifox: { speed: 2, load: 6 },
	mossling: { speed: 1, load: 8 },
	aquafin: { speed: 2, load: 5 },
	embercub: { speed: 2, load: 7 },
	crystowl: { speed: 2, load: 8 },
	amethyst: { speed: 2, load: 9 },
	starwhisp: { speed: 3, load: 10 },
};

export type Role = "carregador" | "trabalhador" | "reprodutor" | "guerreiro";
export type Resource = "madeira" | "pedra" | "agua" | "polen" | "cristal";
type Activity =
	| "nesting"
	| "mining"
	| "depleted"
	| "idle"
	| "walking"
	| "carrying"
	| "gathering"
	| "loading"
	| "waiting"
	| "unloading"
	| "blocked"
	| "resting"
	| "full";
export type Creature = {
	id: string;
	species: Species;
	genes: Genome;
	ivs?: IVs;
	affinities: Resource[];
	origin?: {
		method: "breed" | "fuse" | "admin";
		version: number;
		parents: [string, string] | [];
		parentSpecies?: [Species, Species];
		cost: Record<string, number>;
		mutations: number[];
		affinityMutation?: Resource;
		commandId: number;
		createdAt: number;
		bornAt: number;
	};
	role: Role;
	level: number;
	position: { x: number; y: number };
	gatherAt?: { x: number; y: number };
	destination?: { x: number; y: number };
	trail?: { x: number; y: number }[];
	approachTicks?: number;
	miningTicks?: number;
	mineOrder?: number;
	transport?: boolean;
	pickup?: { x: number; y: number; resource: Resource; elapsed: number };
	task: Resource | null;
	energy: number;
	activity: Activity;
	cargo: {
		resource: Resource;
		amount: number;
		phase?: number;
		fromDepot?: boolean;
		unloadSteps?: number;
	} | null;
};

export function energyByGene(c: Pick<Creature, "species" | "genes">) {
	const [affinity, form] = SPECIES[c.species].genes;
	return {
		affinity: c.genes[0] === affinity ? 0 : energyBonus.affinity,
		form: c.genes[1] === form ? 0 : energyBonus.form,
	};
}

export function geneticEnergy(c: Pick<Creature, "species" | "genes">) {
	const bonus = energyByGene(c);
	return bonus.affinity + bonus.form;
}

export function movementSpeed(c: Creature) {
	return traits[c.species].speed + (c.ivs?.speed ?? 0);
}

export function maxEnergy(c: Pick<Creature, "species" | "level" | "genes" | "ivs">) {
	const levels = baseEnergy[SPECIES[c.species].rarity];
	return levels[c.level - 1] + geneticEnergy(c) + (c.ivs?.energy ?? 0);
}

export function individual(
	species: Species,
	index: number,
	id: string = randomUUID(),
	genes: Genome = [...SPECIES[species].genes],
	affinities: Resource[] = [],
	ivs?: IVs,
): Creature {
	const role = fixedRoles[species];
	const worker = role === "trabalhador";
	return {
		id,
		species,
		genes,
		...(ivs && { ivs }),
		affinities,
		role,
		...(role === "carregador" ? { transport: true } : {}),
		level: 1,
		position: [
			{ x: 5, y: 6 },
			{ x: 7, y: 6 },
			{ x: 6, y: 7 },
			{ x: 6, y: 5 },
		][index % 4],
		task: worker ? (index % 2 ? "pedra" : "madeira") : null,
		energy: maxEnergy({ species, genes, ivs, level: 1 }),
		activity: worker ? "walking" : "idle",
		cargo: null,
	};
}

// Upgrade v0.4 individuals in place without changing their identities or levels.
export function restoreCreatures(creatures: Creature[]) {
	let changed = false;
	for (const [index, c] of creatures.entries()) {
		// Preserve pre-v9 haulers as dedicated creatures of the same rarity.
		if (c.role === "carregador" && fixedRoles[c.species] === "trabalhador") {
			c.species = SPECIES[c.species].rarity === "Épica" ? "nebul" : "cargol";
			changed = true;
		}
		if (c.role !== fixedRoles[c.species]) {
			c.role = fixedRoles[c.species];
			c.task = null;
			delete c.transport;
			delete c.pickup;
			delete c.gatherAt;
			delete c.miningTicks;
			delete c.mineOrder;
			if (c.activity !== "nesting") c.activity = c.cargo ? "carrying" : "idle";
			changed = true;
		}
		if (!c.position || !c.genes) {
			creatures[index] = { ...individual(c.species, index, c.id), ...c };
			changed = true;
		}
		const restored = creatures[index];
		if (!restored.affinities) {
			restored.affinities = legacyAffinities(restored.genes[0]);
			changed = true;
		}
		const limit = maxEnergy(restored);
		if (c.energy === undefined || c.energy > limit) {
			restored.energy = limit;
			changed = true;
		}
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
