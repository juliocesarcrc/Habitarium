import {
	individualBonuses,
	inheritancePercent,
} from "./config/individual.config.js";
import type { Roll } from "./breeding.js";

export type IVs = Record<keyof typeof individualBonuses, number>;

export function drawIVs(
	roll: Roll,
	parents?: [{ ivs?: IVs }, { ivs?: IVs }],
	bonus = 0,
): IVs {
	function draw(stat: keyof IVs) {
		if (parents && roll(100) < Math.min(100, inheritancePercent + bonus)) {
			const inherited = parents[roll(100) < 50 ? 0 : 1].ivs?.[stat];
			// A legacy parent has no value to pass on. Zero is a valid IV.
			if (inherited !== undefined) return inherited;
		}
		const { chance, max } = individualBonuses[stat];
		return roll(100) < chance ? 1 + roll(max) : 0;
	}
	return {
		hp: draw("hp"),
		attack: draw("attack"),
		armor: draw("armor"),
		speed: draw("speed"),
		energy: draw("energy"),
	};
}
