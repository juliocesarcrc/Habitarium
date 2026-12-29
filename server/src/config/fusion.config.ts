import type { Rarity } from "../../../shared/src/protocol.js";
import type { Cost } from "./reproduction.config.js";

type FusionConfig = {
	rarityPercent: Record<Rarity, number>[];
	affinityInheritancePercent: number;
	cost: Cost;
	requiredBuilding: "laboratorio" | "casa" | "torre" | "deposito" | null;
	xp: number;
};

// Salve e reinicie com npm start. Custo, construção exigida e XP valem para todos os pares.
export const fusion: FusionConfig = {
	// Chance por afinidade de cada pai. Use um inteiro de 0 a 100.
	affinityInheritancePercent: 75,
	cost: { cristal: 2, polen: 15 },
	requiredBuilding: "laboratorio",
	xp: 25,
	// Some os pontos dos dois pais: comum 0, incomum 1, rara 2, épica 3, lendária 4.
	// Cada linha soma 100%. Ex.: rara + épica usa a linha 5.
	rarityPercent: [
		/* 0 */ { Comum: 30, Incomum: 35, Rara: 25, Épica: 8, Lendária: 2 },
		/* 1 */ { Comum: 25, Incomum: 32, Rara: 29, Épica: 11, Lendária: 3 },
		/* 2 */ { Comum: 20, Incomum: 29, Rara: 32, Épica: 15, Lendária: 4 },
		/* 3 */ { Comum: 16, Incomum: 25, Rara: 34, Épica: 19, Lendária: 6 },
		/* 4 */ { Comum: 12, Incomum: 21, Rara: 35, Épica: 24, Lendária: 8 },
		/* 5 */ { Comum: 9, Incomum: 17, Rara: 34, Épica: 29, Lendária: 11 },
		/* 6 */ { Comum: 6, Incomum: 13, Rara: 32, Épica: 34, Lendária: 15 },
		/* 7 */ { Comum: 4, Incomum: 9, Rara: 28, Épica: 39, Lendária: 20 },
		/* 8 */ { Comum: 2, Incomum: 6, Rara: 22, Épica: 43, Lendária: 27 },
	],
};
