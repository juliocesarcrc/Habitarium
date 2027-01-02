// Edite aqui e reinicie com npm start. Use ponto para casas decimais.
// Chances em porcentagem (1 = 1%, 0.2 = 0,2%). A segunda opção recebe o restante.
// Ao rebalancear, incremente version para identificar a regra na linhagem.
import type { Rarity } from "../../../shared/src/protocol.js";
import { taskSeconds } from "./task-speed.config.js";
import type { Role } from "../creatures.js";

export type Cost = Partial<
	Record<"madeira" | "pedra" | "agua" | "polen" | "cristal", number>
>;

// Capacidade para indivíduos e ovos. As vagas são reservadas na criação do ovo.
export const population = { base: 4, perHouseLevel: 2 };
export const laboratoryCost = {
	madeira: 50,
	pedra: 35,
	cristal: 3,
} satisfies Cost;

// Uma profissão por espécie. Mudanças também se aplicam às colônias salvas.
export const fixedRoles = {
	Lumifox: "trabalhador",
	Cargol: "carregador",
	Bronzim: "guerreiro",
	Brotim: "trabalhador",
	Folina: "reprodutor",
	Trevol: "carregador",
	Azurim: "trabalhador",
	Zafiro: "guerreiro",
	Bruce: "guerreiro",
	Folhacero: "guerreiro",
	Marol: "carregador",
	Bjorn: "carregador",
	Violeta: "reprodutor",
	Noctis: "guerreiro",
	Nebul: "carregador",
	Solario: "trabalhador",
	Aurora: "reprodutor",
	Aureol: "carregador",
	Musguito: "trabalhador",
	Aquafin: "reprodutor",
	Brasecub: "guerreiro",
	Cristalume: "reprodutor",
	Ametilo: "trabalhador",
	Estelisco: "guerreiro",
} as const satisfies Record<keyof typeof founderGenes, Role>;

export const reproduction: Reproduction = {
	version: 17,
	mutationPercent: 1, // por gene, após escolher o progenitor
	firstParentGenePercent: 50,

	spawn: { x: 6, y: 5 }, // busca uma célula livre próxima se estiver ocupada

	egg: {
		// A geração usa a média dos tempos das duas espécies, antes do desconto do ninho.
		generationSeconds: {
			Comum: taskSeconds(60, "Comum"),
			Incomum: taskSeconds(60, "Incomum"),
			Rara: taskSeconds(60, "Rara"),
			Épica: taskSeconds(60, "Épica"),
			Lendária: taskSeconds(60, "Lendária"),
		},
		nestDiscountPercent: [0, 15, 30], // N1, N2, N3
		nestCost: { madeira: 20, pedra: 10 },
		incubatorCost: { madeira: 20, pedra: 15 },

		// Segundos por raridade, em ordem crescente. Chances de ovos em egg-probabilities.config.ts.
		incubationSeconds: {
			Comum: 60,
			Incomum: 120,
			Rara: 300,
			Épica: 600,
			Lendária: 900,
		},
		cost: { agua: 10, polen: 10 },
		requiredRole: "reprodutor",
		firstParentSpeciesPercent: 50,
		xp: 0, // concedido ao criar o ovo
	},
};

// Genes iniciais por espécie, na ordem elemento e forma.
// Os genes já herdados em partidas salvas permanecem inalterados.
export const founderGenes = {
	Lumifox: ["luz", "raposa"],
	Cargol: ["natureza", "nadador"],
	Bronzim: ["fogo", "felino"],
	Brotim: ["natureza", "musgo"],
	Folina: ["agua", "ave"],
	Trevol: ["natureza", "nadador"],
	Azurim: ["natureza", "musgo"],
	Zafiro: ["fogo", "felino"],
	Bruce: ["natureza", "bicho-pau"],
	Folhacero: ["natureza", "louva-a-deus"],
	Marol: ["natureza", "nadador"],
	Bjorn: ["cristal", "besouro"],
	Violeta: ["agua", "ave"],
	Noctis: ["fogo", "felino"],
	Nebul: ["natureza", "nadador"],
	Solario: ["natureza", "musgo"],
	Aurora: ["agua", "ave"],
	Aureol: ["natureza", "nadador"],
	Musguito: ["natureza", "musgo"],
	Aquafin: ["agua", "nadador"],
	Brasecub: ["fogo", "felino"],
	Cristalume: ["cristal", "ave"],
	Ametilo: ["cristal", "raposa"],
	Estelisco: ["luz", "cosmico"],
} as const;

// Mercado de ovos. Cada passo acrescenta 12 horas e um ponto percentual.
const listingTerms = {
	minHours: 24,
	stepHours: 12,
	maxHours: 168,
	basePercent: 10,
	stepPercent: 1,
};
const { minHours, stepHours, maxHours, basePercent, stepPercent } = listingTerms;
const steps = (maxHours - minHours) / stepHours;
if (
	!Object.values(listingTerms).every(Number.isSafeInteger) ||
	minHours < 24 || stepHours !== 12 || !Number.isInteger(steps) || steps < 0 ||
	basePercent < 0 || stepPercent <= 0 || basePercent + steps * stepPercent >= 100
)
	throw Error("Prazos ou taxas inválidos no mercado de ovos");

export const eggMarket = {
	firstWins: { grove: 2, marsh: 3, ridge: 5, siege: 4 } as Record<
		string,
		number
	>,
	terms: Array.from({ length: steps + 1 }, (_, i) => ({
		hours: minHours + i * stepHours,
		feePercent: basePercent + i * stepPercent,
	})),
	maxPrice: 1000000,
	maxListings: 10,
};
for (const n of [
	...Object.values(eggMarket.firstWins),
	eggMarket.maxListings,
	eggMarket.maxPrice,
]) {
	if (!Number.isSafeInteger(n) || n < 1 || n > 1000000)
		throw Error("Valor inválido no mercado de ovos");
}
type Reproduction = {
	version: number;
	mutationPercent: number;
	firstParentGenePercent: number;

	spawn: { x: number; y: number };
	egg: {
		incubationSeconds: Record<Rarity, number>;
		cost: Cost;
		requiredRole: "reprodutor";
		generationSeconds: Record<Rarity, number>;
		nestDiscountPercent: [number, number, number];
		nestCost: Cost;
		incubatorCost: Cost;

		firstParentSpeciesPercent: number;
		xp: number;
	};
};
