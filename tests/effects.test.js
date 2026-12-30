import { grant } from "../dist/server/src/economy.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
	colonyCues,
	mapEffects,
	workCountdown,
} from "../dist/client/src/art.js";
import { newPlayer } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";

test("efeitos refletem somente ganhos confirmados e respeitam o limite de estoque", () => {
	const p = newPlayer("a", "Teste");
	p.resources.madeira = 199;
	const before = snapshotPlayer(structuredClone(p));
	grant(p, { madeira: 12, pedra: 6, polen: 3 });
	const after = snapshotPlayer(p);
	assert.deepEqual(colonyCues(null, after), []);
	assert.deepEqual(colonyCues({ ...before, id: "b" }, after), []);
	assert.deepEqual(colonyCues(after, after), []);
	assert.deepEqual(
		colonyCues(before, after).map((c) => [c.icon, c.label]),
		[
			["madeira", "+1"],
			["pedra", "+6"],
			["polen", "+3"],
		],
	);
	assert.deepEqual(colonyCues(after, before), []);
});

test("efeitos seguem os locais de construção, evolução, ninho, incubação e nascimento", () => {
	const before = snapshotPlayer(newPlayer("a", "Teste"));
	const nest = { x: 4, y: 3, startedAt: 1 },
		incubator = { x: 5, y: 8 };
	before.nests.push(nest);
	const next = structuredClone(before);
	next.nests = [];
	next.buildings.push({ x: 2, y: 1, type: "casa", level: 1 });
	next.creatures[0].level++;
	next.eggs.push({ id: "novo" });
	assert.deepEqual(
		colonyCues(before, next).map((c) => [c.label, c.tile.x, c.tile.y]),
		[
			["Nível 1", 2, 1],
			["Nível 2", 5, 6],
			["Ovo pronto", 4, 3],
		],
	);
	const incubating = structuredClone(next);
	incubating.eggs[0].incubator = incubator;
	assert.deepEqual(
		colonyCues(next, incubating).map((c) => c.label),
		["Incubando"],
	);
	const born = structuredClone(incubating);
	born.eggs = [];
	born.creatures.push({ ...next.creatures[0], id: "novo" });
	assert.deepEqual(
		colonyCues(incubating, born).map((c) => c.label),
		["Nasceu!"],
	);
});
test("fila visual limitada, temporária e descartável ao desconectar", () => {
	const fx = mapEffects((x, y) => ({ x, y }));
	let count = 0;
	const ctx = {
		save() {},
		restore() {},
		measureText() {
			return { width: 16 };
		},
		beginPath() {},
		roundRect() {},
		fill() {},
		fillText() {
			count++;
		},
	};
	const cues = Array.from({ length: 30 }, (_, x) => ({
		tile: { x, y: 1 },
		label: "+1",
		icon: "agua",
	}));
	fx.push(cues, 0);
	assert.equal(fx.draw(ctx, 200), true);
	assert.equal(count, 12);
	assert.equal(fx.draw(ctx, 1500), false);
	fx.push(cues, 1600);
	fx.clear();
	assert.equal(fx.draw(ctx, 1700), false);
});

test("contador mostra décimos somente abaixo de um segundo", () => {
	for (const [ms, label] of [
		[2800, "3 s"],
		[1001, "2 s"],
		[1000, "1 s"],
		[999, "0,9 s"],
		[500, "0,5 s"],
		[1, "0,1 s"],
		[0, ""],
		[-1, ""],
	])
		assert.equal(workCountdown(ms), label);
});
