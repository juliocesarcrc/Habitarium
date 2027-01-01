import type { Rarity } from "../../../shared/src/protocol.js";

// Uma tentativa por carga. Cada coluna soma 100% entre os encontros.
export const encounterPercent = 1;
export const fish = [
	{ id: "pingo", name: "Pingo", rarity: "Comum", lake: 26, spring: 26.65 },
	{ id: "brasa", name: "Brasa", rarity: "Comum", lake: 20, spring: 20 },
	{ id: "limao", name: "Limão", rarity: "Comum", lake: 15, spring: 15 },
	{ id: "pintado", name: "Pintado", rarity: "Comum", lake: 11, spring: 11 },
	{ id: "fita", name: "Fita", rarity: "Comum", lake: 8, spring: 8 },
	{ id: "goiaba", name: "Goiaba", rarity: "Incomum", lake: 6, spring: 6 },
	{ id: "vitoria", name: "Vitória", rarity: "Incomum", lake: 5, spring: 0 },
	{ id: "gota", name: "Gota", rarity: "Incomum", lake: 0, spring: 4.5 },
	{ id: "tangerina", name: "Tangerina", rarity: "Incomum", lake: 3.5, spring: 3.5 },
	{ id: "veleiro", name: "Veleiro", rarity: "Rara", lake: 2.5, spring: 2.5 },
	{ id: "farolim", name: "Farolim", rarity: "Rara", lake: 1.5, spring: 1.5 },
	{ id: "rubi", name: "Rubi", rarity: "Rara", lake: 0.8, spring: 0.8 },
	{ id: "luar", name: "Luar", rarity: "Épica", lake: 0.5, spring: 0 },
	{ id: "opala", name: "Opala", rarity: "Épica", lake: 0, spring: 0.35 },
	{ id: "solario", name: "Solário", rarity: "Lendária", lake: 0.15, spring: 0.15 },
	{ id: "boreal", name: "Boreal", rarity: "Lendária", lake: 0.05, spring: 0.05 },
] as const satisfies readonly {
	id: string; name: string; rarity: Rarity; lake: number; spring: number;
}[];
