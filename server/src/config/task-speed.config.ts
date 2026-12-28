import { rarities, type Rarity } from "../../../shared/src/protocol.js";

// Redução percentual da duração. Um passo de simulação fina dura 100 ms.
export const taskReduction: Record<Rarity, number> = {
	Comum: 0,
	Incomum: 10,
	Rara: 20,
	Épica: 30,
	Lendária: 40,
};
for (const [i, key] of rarities.entries()) {
	const reduction = taskReduction[key];
	if (
		!Number.isInteger(reduction) ||
		reduction % 10 !== 0 ||
		reduction >= 100 ||
		(i === 0 ? reduction !== 0 : reduction <= taskReduction[rarities[i - 1]])
	)
		throw Error("Redução por raridade inválida");
}
export function taskSeconds(base: number, rarity: Rarity) {
	return (base * (100 - taskReduction[rarity])) / 100;
}
