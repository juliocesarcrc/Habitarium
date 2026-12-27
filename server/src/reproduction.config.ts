// Edite aqui e reinicie com npm start. Use ponto para casas decimais.
// Chances em porcentagem (1 = 1%, 0.2 = 0,2%). A segunda opção recebe o restante.
// Ao rebalancear, incremente version para identificar a regra na linhagem.
import type { Role } from "./creatures.js";

type Cost = Partial<
	Record<"madeira" | "pedra" | "agua" | "polen" | "cristal", number>
>;

// Capacidade para indivíduos e ovos. As vagas são reservadas já na incubação.
export const population = { base: 4, perHouseLevel: 2 };
export const laboratoryCost = {
	madeira: 50,
	pedra: 35,
	cristal: 3,
} satisfies Cost;

export const reproduction: Reproduction = {
	version: 1,
	mutationPercent: 1, // por gene, após escolher o progenitor
	firstParentGenePercent: 50,
	newbornRole: "trabalhador",
	spawn: { x: 6, y: 5 }, // busca uma célula livre próxima se estiver ocupada

	egg: {
		incubationSeconds: 60,
		cost: { agua: 10, polen: 10 },
		requiredRole: "reprodutor", // null dispensa o requisito
		firstParentSpeciesPercent: 50,
		xp: 0, // concedido ao iniciar a incubação
	},

	fusion: {
		cost: { cristal: 2, polen: 15 },
		requiredBuilding: "laboratorio",
		xp: 25,
		// Pares em ordem alfabética. Cada linha deve somar 100. Omita resultados sem chance.
		recipes: {
			"lumifox+mossling": { mossling: 64.8, embercub: 35, starwhisp: 0.2 },
			"aquafin+mossling": { mossling: 91.8, crystowl: 8, starwhisp: 0.2 },
			"aquafin+embercub": { aquafin: 91, crystowl: 8, starwhisp: 1 },
		},
	},
};

// Genes iniciais por espécie, na ordem afinidade e forma.
// Os genes já herdados em partidas salvas permanecem inalterados.
export const founderGenes = {
	lumifox: ["luz", "raposa"],
	mossling: ["natureza", "musgo"],
	aquafin: ["agua", "nadador"],
	embercub: ["fogo", "felino"],
	crystowl: ["cristal", "ave"],
	starwhisp: ["luz", "cosmico"],
} as const;

type Reproduction = {
	version: number;
	mutationPercent: number;
	firstParentGenePercent: number;
	newbornRole: Role;
	spawn: { x: number; y: number };
	egg: {
		incubationSeconds: number;
		cost: Cost;
		requiredRole: Role | null;
		firstParentSpeciesPercent: number;
		xp: number;
	};
	fusion: {
		cost: Cost;
		requiredBuilding: "laboratorio" | "casa" | "torre" | "deposito" | null;
		xp: number;
		recipes: Record<string, Partial<Record<keyof typeof founderGenes, number>>>;
	};
};
