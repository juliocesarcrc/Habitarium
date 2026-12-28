import { test } from "node:test";
import assert from "node:assert/strict";
import {
	mapPoint,
	pickCreature,
	sampleTrail,
} from "../dist/client/src/camera.js";
test("coordenadas do mapa independem do zoom, da rolagem e da resolução", () => {
	for (const zoom of [1, 1.5, 2.75, 4]) {
		const rect = { left: -217, top: 32, width: 480 * zoom, height: 325 * zoom };
		assert.deepEqual(
			mapPoint(rect.left + 224 * zoom, rect.top + 142 * zoom, rect, 960, 650),
			{ x: 448, y: 284 },
		);
	}
});
test("seleção usa o sprite mais próximo, o contador e a ordem da pilha", () => {
	const groups = [
		{ x: 10, y: 10, ids: ["a", "b", "c"] },
		{ x: 42, y: 26, ids: ["d"] },
	];
	for (const [active, id] of [
		[null, "a"],
		["a", "b"],
		["b", "c"],
		["c", "a"],
		["d", "a"],
	]) {
		assert.equal(pickCreature(groups, { x: 10, y: 10 }, active), id);
	}
	assert.equal(pickCreature(groups, { x: 24, y: -1 }, "b"), "c");
	assert.equal(pickCreature(groups, { x: 42, y: 26 }, "b"), "d");
	assert.equal(pickCreature(groups, { x: 80, y: 80 }, "a"), undefined);
});
test("arraste leva o indivíduo visível e a animação segue as curvas do servidor", () => {
	const group = { x: 1, y: 2, ids: ["a", "b"] };
	assert.equal(pickCreature([group], group, "a", false), "a");
	assert.equal(pickCreature([group], group, "b", false), "b");
	const route = [
		{ x: 2, y: 2 },
		{ x: 3, y: 2 },
		{ x: 3, y: 3 },
	];
	assert.deepEqual(sampleTrail(route, 250, 1000), {
		x: 2.5,
		y: 2,
		right: true,
		frame: 2,
	});
	assert.deepEqual(sampleTrail(route, 750, 1000), {
		x: 3,
		y: 2.5,
		right: false,
		frame: 2,
	});
	assert.equal(sampleTrail(route, 1000, 1000), undefined);
});
