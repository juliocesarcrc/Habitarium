import assert from "node:assert/strict";
import test from "node:test";
import { expansionOffer } from "../dist/server/src/config/expansion.config.js";
import { weeklyMission } from "../dist/server/src/config/progression.config.js";
import { eggMarket } from "../dist/server/src/config/reproduction.config.js";
import { emptyExchange, exchangeEggs } from "../dist/server/src/eggExchange.js";

const initial = Object.values(eggMarket.firstWins).reduce((sum, n) => sum + n, 0);
const weekMs = 7 * 24 * 3600000;

// Equal demand and supply isolate fee depletion from wealth redistribution.
// Both buyers must be able to pay before either seller receives the proceeds.
function simulate(price, hours, { patrol = true, expand = false, demand = 1 } = {}) {
	const { feePercent } = eggMarket.terms.find((term) => term.hours === hours);
	const fee = Math.ceil(price * feePercent / 100);
	const opening = initial - (expand ? expansionOffer(0).seals : 0);
	const pair = ["a", "b"].map((id) => ({
		id, name: id, exchange: { ...emptyExchange(), seals: opening },
		eggs: [{ id, rarity: "Comum", readyAt: null }],
		creatures: [], buildings: [], nests: [],
	}));
	let purchases = 0;
	for (let week = 1; week <= 26; week++) {
		const income = patrol ? weeklyMission.seals : 0;
		for (const side of pair) side.exchange.seals += income;
		for (let round = 0; round < demand; round++) {
			const now = week * weekMs + round;
			if (pair.some((side) => side.exchange.seals < price)) break;
			for (const seller of pair) {
				assert.ok(exchangeEggs(seller, undefined, {
					kind: "list", egg: seller.eggs[0].id, hours, price, fee,
				}, now));
			}
			for (const [i, seller] of pair.entries()) {
				assert.ok(exchangeEggs(pair[1 - i], seller, {
					kind: "buy", listing: seller.exchange.listings[0].id, seller: seller.id, price,
				}, now));
			}
			purchases++;
		}
		for (const side of pair) {
			assert.equal(side.exchange.seals, opening + week * income - purchases * fee);
			assert.equal(side.eggs.length, 1);
			assert.equal(side.exchange.listings.length, 0);
		}
	}
	return purchases;
}

test("circulação por colônia após as primeiras vitórias em 26 semanas", (t) => {
	for (const [price, hours, expected] of [
		[2, 24, [13, 26, 26, 52]],
		[2, 168, [13, 26, 26, 52]],
		[5, 24, [10, 26, 26, 52]],
		[5, 168, [5, 26, 26, 52]],
		[10, 24, [5, 26, 26, 52]],
		[10, 168, [2, 26, 26, 45]],
	]) {
		const counts = [
			simulate(price, hours, { patrol: false }),
			simulate(price, hours),
			simulate(price, hours, { expand: true }),
			simulate(price, hours, { demand: 2 }),
		];
		t.diagnostic(`${price} selos, ${hours} h — sem patrulha / com patrulha / com expansão / demanda dupla: ${counts.join(" / ")}`);
		assert.deepEqual(counts, expected);
	}
});
