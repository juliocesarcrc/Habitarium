import {
	founderGenes,
	reproduction,
	laboratoryCost,
	population,
} from "./reproduction.config.js";
import { size } from "../../shared/src/protocol.js";
export const SPECIES = {
	lumifox: {
		name: "Lumifox",
		color: "#f5c85b",
		rarity: "Comum",
		genes: founderGenes.lumifox,
	},
	mossling: {
		name: "Musguito",
		color: "#78bd79",
		rarity: "Comum",
		genes: founderGenes.mossling,
	},
	aquafin: {
		name: "Aquafin",
		color: "#65b9dc",
		rarity: "Comum",
		genes: founderGenes.aquafin,
	},
	embercub: {
		name: "Brasecub",
		color: "#ed8658",
		rarity: "Incomum",
		genes: founderGenes.embercub,
	},
	crystowl: {
		name: "Cristalume",
		color: "#b69be8",
		rarity: "Rara",
		genes: founderGenes.crystowl,
	},
	starwhisp: {
		name: "Estelisco",
		color: "#f3e7ff",
		rarity: "Lendária",
		genes: founderGenes.starwhisp,
	},
} as const;

export type Species = keyof typeof SPECIES;
export type Genome = [string, string];
export function toWeight(percent: number) {
	const units = Math.round(percent * 100);
	if (
		!Number.isFinite(percent) ||
		percent < 0 ||
		percent > 100 ||
		units / 100 !== percent
	)
		throw Error("Percentual inválido (0 a 100, duas casas decimais)");
	return units;
}
const { egg, fusion } = reproduction;
export const rules = {
	version: reproduction.version,
	loci: ["afinidade", "forma"],
	scale: 10000,
	inheritFirst: toWeight(reproduction.firstParentGenePercent),
	mutation: toWeight(reproduction.mutationPercent),
	firstSpecies: toWeight(egg.firstParentSpeciesPercent),
	breeder: egg.requiredRole,
	incubationMs: egg.incubationSeconds * 1000,
	eggCost: egg.cost,
	eggXp: egg.xp,
	fusionCost: fusion.cost,
	fusionXp: fusion.xp,
	requiredBuilding: fusion.requiredBuilding,
	newbornRole: reproduction.newbornRole,
	spawn: reproduction.spawn,
};
export const alleles = rules.loci.map((_, i) => [
	...new Set(Object.values(SPECIES).map((s) => s.genes[i])),
]);
export type Distribution = Partial<Record<Species, number>>;
export const recipes: Record<string, Distribution> = Object.fromEntries(
	Object.entries(fusion.recipes).map(([pair, options]) => [
		pair,
		Object.fromEntries(
			Object.entries(options).map(([species, percent]) => [
				species,
				toWeight(percent),
			]),
		),
	]),
);
export function recipe(a: Species, b: Species) {
	return recipes[[a, b].sort().join("+")];
}

export function validateCatalog(
	table: Record<string, Distribution>,
	config = rules,
) {
	if (
		!Number.isSafeInteger(config.version) ||
		config.version < 1 ||
		!Number.isSafeInteger(config.incubationMs) ||
		config.incubationMs < 1 ||
		config.incubationMs > Number.MAX_SAFE_INTEGER - Date.now()
	)
		throw Error("Versão ou tempo de incubação inválido");
	if (
		![population.base, population.perHouseLevel].every(
			(value) => Number.isSafeInteger(value) && value >= 0,
		)
	)
		throw Error("Capacidade de moradia inválida");
	for (const cost of [config.eggCost, config.fusionCost, laboratoryCost]) {
		for (const [resource, value] of Object.entries(cost)) {
			if (
				!["madeira", "pedra", "agua", "polen", "cristal"].includes(resource) ||
				!Number.isSafeInteger(value) ||
				value < 0
			)
				throw Error("Custo inválido");
		}
	}
	if (
		![config.eggXp, config.fusionXp].every(
			(value) => Number.isSafeInteger(value) && value >= 0 && value <= 1000000,
		)
	)
		throw Error("XP inválido");
	if (
		![config.spawn.x, config.spawn.y].every(
			(n) => Number.isInteger(n) && n >= 0 && n < size,
		)
	)
		throw Error("Posição de nascimento inválida");
	if (
		!Number.isSafeInteger(config.scale) ||
		config.scale <= 0 ||
		config.scale >= 2 ** 48 ||
		![config.inheritFirst, config.mutation, config.firstSpecies].every(
			(n) => Number.isInteger(n) && n >= 0 && n <= config.scale,
		) ||
		!Object.keys(table).length ||
		alleles.some((a) => a.length < 2)
	)
		throw Error("Configuração genética inválida.");
	for (const [pair, weights] of Object.entries(table)) {
		const parents = pair.split("+");
		if (
			parents.length !== 2 ||
			parents[0] >= parents[1] ||
			parents.some((id) => !Object.hasOwn(SPECIES, id))
		)
			throw Error("Par inválido");
		let total = 0;
		for (const [id, weight] of Object.entries(weights)) {
			if (
				!Object.hasOwn(SPECIES, id) ||
				!Number.isSafeInteger(weight) ||
				weight <= 0
			)
				throw Error("Resultado inválido");
			total += weight;
		}
		if (total !== config.scale) throw Error("Distribuição não normalizada");
	}
}
validateCatalog(recipes);
