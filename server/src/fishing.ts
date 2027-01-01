import { createHmac } from "node:crypto";
import { encounterPercent, fish } from "./config/fishing.config.js";
import type { Player } from "./game.js";

type Habitat = "lake" | "spring";
export type Collection = Partial<Record<(typeof fish)[number]["id"], {
	count: number;
	firstAt: number;
}>>;

// Sorteios em centésimos de ponto percentual, de 0 a 9999.
export function drawFish(habitat: Habitat, encounter: number, ticket: number) {
	if (encounter >= Math.round(encounterPercent * 100)) return;
	for (const item of fish) {
		ticket -= Math.round(item[habitat] * 100);
		if (ticket < 0) return item.id;
	}
}

export function collectWater(p: Player, worker: string, habitat: Habitat, at: number) {
	// O mesmo instante simulado dá o mesmo resultado online e na retomada.
	const rolls = createHmac("sha256", p.fishingSeed)
		.update(`${worker}:${p.workPhase}`).digest();
	const percent = (offset: number) =>
		Math.floor((rolls.readUInt32BE(offset) / 2 ** 32) * 10000);
	const id = drawFish(habitat, percent(0), percent(4));
	if (!id) return;
	p.progress.fish[id] ??= { count: 0, firstAt: at };
	p.progress.fish[id].count++;
}
