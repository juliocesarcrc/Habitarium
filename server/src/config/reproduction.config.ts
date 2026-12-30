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
	lumifox: "trabalhador",
	cargol: "carregador",
	bronzim: "guerreiro",
	brotim: "trabalhador",
	folina: "reprodutor",
	trevol: "carregador",
	azurim: "trabalhador",
	zafiro: "guerreiro",
	folhacero: "guerreiro",
	marol: "carregador",
	bjorn: "carregador",
	violeta: "reprodutor",
	noctis: "guerreiro",
	nebul: "carregador",
	solario: "trabalhador",
	aurora: "reprodutor",
	aureol: "carregador",
	mossling: "trabalhador",
	aquafin: "reprodutor",
	embercub: "guerreiro",
	crystowl: "reprodutor",
	amethyst: "trabalhador",
	starwhisp: "guerreiro",
} as const satisfies Record<keyof typeof founderGenes, Role>;

export const reproduction: Reproduction = {
	version: 16,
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
	lumifox: ["luz", "raposa"],
	cargol: ["natureza", "nadador"],
	bronzim: ["fogo", "felino"],
	brotim: ["natureza", "musgo"],
	folina: ["agua", "ave"],
	trevol: ["natureza", "nadador"],
	azurim: ["natureza", "musgo"],
	zafiro: ["fogo", "felino"],
	folhacero: ["natureza", "louva-a-deus"],
	marol: ["natureza", "nadador"],
	bjorn: ["cristal", "besouro"],
	violeta: ["agua", "ave"],
	noctis: ["fogo", "felino"],
	nebul: ["natureza", "nadador"],
	solario: ["natureza", "musgo"],
	aurora: ["agua", "ave"],
	aureol: ["natureza", "nadador"],
	mossling: ["natureza", "musgo"],
	aquafin: ["agua", "nadador"],
	embercub: ["fogo", "felino"],
	crystowl: ["cristal", "ave"],
	amethyst: ["cristal", "raposa"],
	starwhisp: ["luz", "cosmico"],
} as const;

// Selos recebidos uma única vez por encontro. Valores em unidades inteiras.
export const eggMarket = {
	firstWins: { grove: 2, marsh: 3, ridge: 5, siege: 4 } as Record<
		string,
		number
	>,
	feePercent: 10, // percentual inteiro de 0 a 99, descontado do vendedor
	maxPrice: 1000000,
	maxListings: 10,
};
if (
	!Number.isInteger(eggMarket.feePercent) ||
	eggMarket.feePercent < 0 ||
	eggMarket.feePercent >= 100
)
	throw Error("Taxa de venda inválida");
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
