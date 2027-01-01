import assert from "node:assert/strict";
import test from "node:test";
import { fish } from "../dist/server/src/config/fishing.config.js";
import { drawFish } from "../dist/server/src/fishing.js";
import { settle } from "../dist/server/src/game.js";
import { banksFor, snapshotPlayer } from "../dist/server/src/world.js";
import { legacyPlayer } from "./legacy.js";

test("1% por coleta, 12 compartilhados e dois exclusivos por habitat", () => {
	assert.equal(fish.length, 16);
	assert.equal(fish.filter(f => f.lake && f.spring).length, 12);
	for (const habitat of ["lake", "spring"]) {
		const counts = new Map();
		for (let i = 0; i < 10000; i++) {
			const id = drawFish(habitat, 99, i);
			assert.equal(drawFish(habitat, 100, i), undefined);
			counts.set(id, (counts.get(id) ?? 0) + 1);
		}
		assert.equal(counts.size, 14);
		for (const f of fish)
			assert.equal(counts.get(f.id) ?? 0, Math.round(f[habitat] * 100));
	}
});

function ready(target) {
	const p = legacyPlayer("fish", "Ana");
	// Sorteio fixo na faixa de Gota (fonte) ou Tangerina (lago).
	p.fishingSeed = "257";
	const position = target ?? banksFor(p).find(b => b.resource === "agua");
	const { x, y } = position;
	Object.assign(p.creatures[0], {
		id: "worker", task: "agua", position: { x, y }, gatherAt: { x, y },
		affinities: ["agua"],
	});
	return p;
}

test("coleta na fonte, retomada, repetidos e data original", () => {
	const p = ready({ x: 5, y: 9 });
	const offline = structuredClone(p);
	for (let i = 0; i < 10; i++) settle(p, i * 1000, (i + 1) * 1000);
	settle(offline, 0, 10000);
	assert.deepEqual(offline.progress.fish, { gota: { count: 1, firstAt: 10000 } });
	assert.deepEqual(offline, p);
	assert.ok(!("fishingSeed" in snapshotPlayer(p)));
	const next = ready({ x: 5, y: 9 });
	next.progress = JSON.parse(JSON.stringify(p.progress));
	settle(next, 11000, 21000);
	assert.deepEqual(next.progress.fish, { gota: { count: 2, firstAt: 10000 } });
});

test("margem usa a tabela do lago e estoque cheio impede o sorteio", () => {
	const p = ready();
	const full = structuredClone(p);
	full.resources.agua = 350;
	settle(p, 0, 10000);
	settle(full, 0, 10000);
	assert.deepEqual(p.progress.fish, { tangerina: { count: 1, firstAt: 10000 } });
	assert.deepEqual(full.progress.fish, {});
});
