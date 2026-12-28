import type { Rarity } from "../../../shared/src/protocol.js";

// Ovos de dois pais comuns. Edite os percentuais e reinicie com npm start.
// Use até duas casas decimais. Exemplo: 0.02 equivale a 0,02%.
// A soma com o bônus máximo deve caber em 100%. O restante é comum.
export const commonParentsPercent = {
	Incomum: 10,
	Rara: 5,
	Épica: 1,
	Lendária: 0.02,
} satisfies Record<Exclude<Rarity, "Comum">, number>;

// Bônus relativo por nível de cada pai acima de comum. Use um inteiro de 0 a 100.
// Com 10, um pai raro (+2 níveis) e um comum elevam 5% para 6%.
export const bonusPerTierPercent = 10;
