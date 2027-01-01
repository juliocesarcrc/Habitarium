import type { Rarity } from "./protocol.js";
export type Breeder = {
	pollen: number;
	generation: number;
	mutation: number;
	inheritance: number;
	rarity: number;
};

// Two breeders contribute their best value per trait, regardless of order.
export function pairBonus(a?: Breeder, b?: Breeder): Breeder {
	const best = (key: keyof Breeder) => Math.max(a?.[key] ?? 0, b?.[key] ?? 0);
	return {
		pollen: best("pollen"),
		generation: best("generation"),
		mutation: best("mutation"),
		inheritance: best("inheritance"),
		rarity: best("rarity"),
	};
}
export function pairCost<T extends { polen?: number }>(
	cost: T,
	bonus: Breeder,
) {
	const result = { ...cost };
	if (result.polen !== undefined)
		result.polen = Math.max(0, result.polen - bonus.pollen);
	return result;
}
export function pairWeights(base: Record<Rarity, number>, bonus: Breeder) {
	const weights = { ...base };
	if (!bonus.rarity) return weights;
	const keys = (Object.keys(base) as Rarity[]).filter((k) => k !== "Comum");
	const total = keys.reduce((sum, k) => sum + base[k], 0);
	if (!total) return weights;
	const rate = Math.min(bonus.rarity, (base.Comum * 100) / total);
	for (const key of keys) {
		const increase = Math.min(
			weights.Comum,
			Math.floor((base[key] * rate) / 100),
		);
		weights[key] += increase;
		weights.Comum -= increase;
	}
	return weights;
}
export function pairTime(
	first: number,
	second: number,
	discount: number,
	bonus: Breeder,
) {
	return Math.ceil(
		((first + second) * (100 - discount) * (100 - bonus.generation)) / 20,
	);
}
export function pairMutation(base: number, scale: number, bonus: Breeder) {
	return Math.min(scale, base + Math.round((bonus.mutation * scale) / 100));
}
