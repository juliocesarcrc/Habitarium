import { individualBonuses } from "./individual.config.js";
import { rarities, type Rarity } from "../../../shared/src/protocol.js";

// Recuperação a cada ciclo de 10 segundos.
export const rest = {
	ground: 4,
	cabin: 8,
	cost: { madeira: 30, pedra: 10 },
};

// Energia máxima antes da genética, nas colunas N1, N2 e N3.
export const baseEnergy: Record<Rarity, [number, number, number]> = {
	Comum: [12, 14, 16],
	Incomum: [15, 17, 19],
	Rara: [18, 20, 22],
	Épica: [22, 24, 26],
	Lendária: [27, 29, 31],
};

// Cada gene diferente do padrão da espécie concede o bônus correspondente.
export const energyBonus = { affinity: 1, form: 1 };

const bonus = energyBonus.affinity + energyBonus.form + individualBonuses.energy.max;
if (Object.values(energyBonus).some((n) => !Number.isSafeInteger(n) || n < 0))
	throw Error("Bônus genético de energia inválido");
for (const [i, rarity] of rarities.entries()) {
	const levels = baseEnergy[rarity];
	for (const [level, amount] of levels.entries()) {
		if (
			!Number.isSafeInteger(amount) ||
			amount <= 0 ||
			(level > 0 && amount <= levels[level - 1]) ||
			(i > 0 && amount < baseEnergy[rarities[i - 1]][level] + bonus)
		)
			throw Error(`Energia inválida para ${rarity} N${level + 1}`);
	}
}
