import { rest } from "./config/energy.config.js";
import { reproduction, laboratoryCost } from "./config/reproduction.config.js";
import { bonuses, laboratoryResearch, research } from "./config/progression.config.js";
export function depositBonus(p: Player) {
	return (
		storageBonus +
		(p.progress.research.includes("engineering") ? bonuses.engineering : 0)
	);
}
import type { Player } from "./game.js";
type Balance = Player["resources"];
type Amount = Partial<Balance>;
export const costs = {
	cabana: rest.cost,
	casa: { madeira: 35, pedra: 10 },
	deposito: { madeira: 25, pedra: 25 },
	laboratorio: laboratoryCost,
	torre: { madeira: 30, pedra: 40 },
	ninho: reproduction.egg.nestCost,
	incubadora: reproduction.egg.incubatorCost,
};
export function capacity(p: Player) {
	return p.buildings.reduce(
		(limit, b) =>
			limit + (b.type === "deposito" ? depositBonus(p) * b.level : 0),
		200,
	);
}
export function pay(p: Player, cost: Amount) {
	const keys = Object.keys(cost) as (keyof Balance)[];
	for (const key of keys) {
		const amount = cost[key] ?? 0;
		if (
			!Number.isSafeInteger(amount) ||
			amount < 0 ||
			!Number.isSafeInteger(p.resources[key]) ||
			p.resources[key] < amount
		)
			return false;
	}
	for (const key of keys) p.resources[key] -= cost[key] ?? 0;
	return true;
}
export function grant(p: Player, reward: Amount) {
	const limit = capacity(p);
	let added = 0;
	for (const key of Object.keys(reward) as (keyof Balance)[]) {
		const amount = reward[key] ?? 0;
		if (!Number.isSafeInteger(amount) || amount <= 0) continue;
		// Never discard legacy stock above the current limit.
		const accepted = Math.max(0, Math.min(amount, limit - p.resources[key]));
		p.resources[key] += accepted;
		added += accepted;
	}
	return added;
}

export const storageBonus = 100;
export const maxLevel = 3;
export function missingUpgradeResearch(p: Player, b: Player["buildings"][number]) {
	if (b.type !== "laboratorio") return;
	const project = laboratoryResearch[b.level + 1];
	if (project && !p.progress.research.includes(project)) return research[project].title;
}

export function upgradeCost(b: Player["buildings"][number]): Amount | null {
	if (
		b.type === "incubadora" ||
		b.type === "cabana" ||
		!Object.hasOwn(costs, b.type) ||
		b.level >= maxLevel
	)
		return null;
	return Object.fromEntries(
		Object.entries(costs[b.type as keyof typeof costs]).map(([key, amount]) => [
			key,
			amount * b.level,
		]),
	);
}
