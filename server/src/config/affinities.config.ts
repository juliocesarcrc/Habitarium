import type { Rarity } from "../../../shared/src/protocol.js";

// Percentuais inteiros. Cada afinidade de cada pai tem uma tentativa independente.
// A mutação pode acrescentar um material ausente nos dois pais.
export const affinityChances = {
	Comum: { inherit: 20, mutation: 5 },
	Incomum: { inherit: 35, mutation: 12 },
	Rara: { inherit: 50, mutation: 25 },
	Épica: { inherit: 65, mutation: 40 },
	Lendária: { inherit: 80, mutation: 60 },
} satisfies Record<Rarity, { inherit: number; mutation: number }>;

export const affinityBonusPercent = 50;

for (const chances of Object.values(affinityChances)) {
	for (const percent of Object.values(chances)) {
		if (!Number.isInteger(percent) || percent < 0 || percent > 100)
			throw Error("Probabilidade de afinidade inválida.");
	}
}
if (!Number.isSafeInteger(affinityBonusPercent) || affinityBonusPercent <= 0)
	throw Error("Bônus de afinidade inválido.");
