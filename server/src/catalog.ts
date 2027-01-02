import { fusion } from "./config/fusion.config.js";
import {
	commonParentsPercent,
	bonusPerTierPercent,
} from "./config/egg-probabilities.config.js";
import {
	fixedRoles,
	founderGenes,
	reproduction,
	laboratoryCost,
	population,
} from "./config/reproduction.config.js";
import { rarities, size, type Rarity } from "../../shared/src/protocol.js";
export const SPECIES = {
	Lumifox: {
		name: "Lumifox",
		color: "#f5c85b",
		rarity: "Comum",
		genes: founderGenes.Lumifox,
	},
	Musguito: {
		name: "Musguito",
		color: "#78bd79",
		rarity: "Comum",
		genes: founderGenes.Musguito,
	},
	Aquafin: {
		name: "Aquafin",
		color: "#65b9dc",
		rarity: "Comum",
		genes: founderGenes.Aquafin,
	},
	Brasecub: {
		name: "Brasecub",
		color: "#ed8658",
		rarity: "Incomum",
		genes: founderGenes.Brasecub,
	},
	Cristalume: {
		name: "Cristalume",
		color: "#b69be8",
		rarity: "Rara",
		genes: founderGenes.Cristalume,
	},
	Ametilo: {
		name: "Ametilo",
		color: "#a47bef",
		rarity: "Épica",
		genes: founderGenes.Ametilo,
	},
	Estelisco: {
		name: "Estelisco",
		color: "#f3e7ff",
		rarity: "Lendária",
		genes: founderGenes.Estelisco,
	},
	Cargol: {
		name: "Cargol",
		color: "#58c4c4",
		rarity: "Comum",
		genes: founderGenes.Cargol,
	},
	Bronzim: {
		name: "Bronzim",
		color: "#58c4c4",
		rarity: "Comum",
		genes: founderGenes.Bronzim,
	},
	Brotim: {
		name: "Brotim",
		color: "#7ccb61",
		rarity: "Incomum",
		genes: founderGenes.Brotim,
	},
	Folina: {
		name: "Folina",
		color: "#7ccb61",
		rarity: "Incomum",
		genes: founderGenes.Folina,
	},
	Trevol: {
		name: "Trévol",
		color: "#7ccb61",
		rarity: "Incomum",
		genes: founderGenes.Trevol,
	},
	Azurim: {
		name: "Azurim",
		color: "#5587dc",
		rarity: "Rara",
		genes: founderGenes.Azurim,
	},
	Zafiro: {
		name: "Zafiro",
		color: "#5587dc",
		rarity: "Rara",
		genes: founderGenes.Zafiro,
	},
	Marol: {
		name: "Marol",
		color: "#5587dc",
		rarity: "Rara",
		genes: founderGenes.Marol,
	},
	Violeta: {
		name: "Violeta",
		color: "#c168de",
		rarity: "Épica",
		genes: founderGenes.Violeta,
	},
	Noctis: {
		name: "Noctis",
		color: "#c168de",
		rarity: "Épica",
		genes: founderGenes.Noctis,
	},
	Nebul: {
		name: "Nébul",
		color: "#c168de",
		rarity: "Épica",
		genes: founderGenes.Nebul,
	},
	Solario: {
		name: "Solário",
		color: "#f4bd4c",
		rarity: "Lendária",
		genes: founderGenes.Solario,
	},
	Aurora: {
		name: "Aurora",
		color: "#f4bd4c",
		rarity: "Lendária",
		genes: founderGenes.Aurora,
	},
	Bjorn: {
		name: "Bjorn",
		color: "#80dcff",
		rarity: "Rara",
		genes: founderGenes.Bjorn,
	},
	Aureol: {
		name: "Auréol",
		color: "#f4bd4c",
		rarity: "Lendária",
		genes: founderGenes.Aureol,
	},
	Bruce: {
		name: "Bruce",
		color: "#92572e",
		rarity: "Rara",
		genes: founderGenes.Bruce,
	},
	Folhacero: {
		name: "Folhácero",
		color: "#b6ed37",
		rarity: "Rara",
		genes: founderGenes.Folhacero,
	},
} as const;

export type Species = keyof typeof SPECIES;

// Legacy portrait filenames and immutable audit entries use the original IDs.
const oldIds: Partial<Record<Species, string>> = {
	Musguito: "mossling",
	Brasecub: "embercub",
	Cristalume: "crystowl",
	Ametilo: "amethyst",
	Estelisco: "starwhisp",
};
export const historicalSpecies = new Map<string, Species>(
	(Object.keys(SPECIES) as Species[]).map(id => [oldIds[id] ?? id.toLowerCase(), id]),
);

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
const { egg } = reproduction;
const scale = 10000;
export function commonEggWeights(percent: typeof commonParentsPercent) {
	const weights: Record<Rarity, number> = {
		Comum: scale,
		Incomum: 0,
		Rara: 0,
		Épica: 0,
		Lendária: 0,
	};
	for (const rarity of rarities) {
		if (rarity === "Comum") continue;
		weights[rarity] = toWeight(percent[rarity]);
		weights.Comum -= weights[rarity];
	}
	if (weights.Comum < 0)
		throw Error("As chances dos ovos de pais comuns ultrapassam 100%.");
	return weights;
}
// Hundredths of a percent times an integer percentage keep even 0.022% exact.
const eggScale = scale * 100;
export function eggTable(percent: typeof commonParentsPercent, bonus: number) {
	if (!Number.isSafeInteger(bonus) || bonus < 0 || bonus > 100)
		throw Error("Bônus de raridade inválido.");
	const base = commonEggWeights(percent);
	return Array.from({ length: 2 * rarities.length - 1 }, (_, tiers) => {
		const weights = { ...base, Comum: eggScale };
		for (const rarity of rarities) {
			if (rarity === "Comum") continue;
			weights[rarity] = base[rarity] * (100 + tiers * bonus);
			weights.Comum -= weights[rarity];
		}
		if (weights.Comum < 0)
			throw Error("As chances com bônus ultrapassam 100%.");
		return weights;
	});
}
export function fusionWeights(percent: (typeof fusion.rarityPercent)[number]) {
	const weights = Object.fromEntries(
		rarities.map((rarity) => [rarity, toWeight(percent[rarity])]),
	) as Record<Rarity, number>;
	if (rarities.some((rarity) => weights[rarity] && !Object.values(SPECIES).some((s) => s.rarity === rarity)))
		throw Error("Raridade de fusão sem espécies.");
	if (Object.values(weights).reduce((sum, weight) => sum + weight, 0) !== scale)
		throw Error("As chances de fusão devem somar 100%.");
	return weights;
}
export function fusionTable(rows: typeof fusion.rarityPercent) {
	if (rows.length !== 2 * rarities.length - 1)
		throw Error("Faltam faixas de fusão ou há faixas em excesso.");
	return Array.from(rows, fusionWeights);
}
export const rules = {
	fusionWeights: fusionTable(fusion.rarityPercent),
	version: reproduction.version,
	loci: ["elemento", "forma"],
	scale,
	eggScale,
	eggRanks: rarities,
	eggWeights: eggTable(commonParentsPercent, bonusPerTierPercent),
	inheritFirst: toWeight(reproduction.firstParentGenePercent),
	mutation: toWeight(reproduction.mutationPercent),
	firstSpecies: toWeight(egg.firstParentSpeciesPercent),
	breeder: egg.requiredRole,
	generationSeconds: egg.generationSeconds,
	nestDiscountPercent: egg.nestDiscountPercent,
	fixedRoles,

	incubationMs: Object.fromEntries(
		rarities.map((r) => [r, egg.incubationSeconds[r] * 1000]),
	) as Record<Rarity, number>,
	eggCost: egg.cost,
	eggXp: egg.xp,
	fusionInheritance: fusion.affinityInheritancePercent,
	fusionCost: fusion.cost,
	fusionXp: fusion.xp,
	requiredBuilding: fusion.requiredBuilding,

	spawn: reproduction.spawn,
};
export const alleles = rules.loci.map((_, i) => [
	...new Set(Object.values(SPECIES).map((s) => s.genes[i])),
]);
export function validateCatalog(config = rules) {
	if (
		!Number.isInteger(config.fusionInheritance) ||
		config.fusionInheritance < 0 ||
		config.fusionInheritance > 100 ||
		!Number.isSafeInteger(config.version) ||
		config.version < 1 ||
		rarities.some((r, i) => {
			const ms = config.incubationMs[r];
			return (
				!Number.isSafeInteger(ms) ||
				ms < 1 ||
				ms > Number.MAX_SAFE_INTEGER - Date.now() ||
				(i > 0 && ms <= config.incubationMs[rarities[i - 1]])
			);
		})
	)
		throw Error("Versão ou tempo de incubação inválido");
	if (
		![population.base, population.perHouseLevel].every(
			(value) => Number.isSafeInteger(value) && value >= 0,
		)
	)
		throw Error("Capacidade de moradia inválida");
	if (
		rarities.some((r, i) => {
			const s = config.generationSeconds[r];
			return (
				!Number.isSafeInteger(s) ||
				s <= 0 ||
				s > 31536000 ||
				(i > 0 && s >= config.generationSeconds[rarities[i - 1]])
			);
		}) ||
		config.nestDiscountPercent.length !== 3 ||
		config.nestDiscountPercent.some(
			(n, i) =>
				!Number.isFinite(n) ||
				n < 0 ||
				n >= 100 ||
				(i > 0 && n <= config.nestDiscountPercent[i - 1]),
		)
	)
		throw Error("Tempo de geração ou desconto do ninho inválido");
	for (const species of Object.keys(SPECIES) as Species[]) {
		if (species !== SPECIES[species].name.normalize("NFD").replace(/\p{M}/gu, ""))
			throw Error(`Identificador diferente do nome da espécie: ${species}`);
		if (
			!["trabalhador", "reprodutor", "guerreiro", "carregador"].includes(
				config.fixedRoles[species],
			)
		)
			throw Error(`Classe inválida ou ausente para ${species}`);
	}
	for (const cost of [
		config.eggCost,
		config.fusionCost,
		laboratoryCost,
		egg.nestCost,
		egg.incubatorCost,
	]) {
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
		alleles.some((a) => a.length < 2)
	)
		throw Error("Configuração genética inválida.");
}
validateCatalog();
