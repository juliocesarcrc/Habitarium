import assert from "node:assert/strict";
import test from "node:test";
import { act, newPlayer } from "../dist/server/src/game.js";
import { navigation, neighbors } from "../dist/server/src/navigation.js";
import { simulate } from "../dist/server/src/work.js";
import { banksFor, sourcesFor, terrainFor } from "../dist/server/src/world.js";

test("fontes variam entre colônias e permanecem fixas durante a produção", () => {
	const types = ["madeira", "pedra", "polen", "cristal"];
	const positions = new Map(types.map((t) => [t, new Set()]));
	for (let i = 0; i < 100; i++) {
		const p = newPlayer(`mapa-${i}`, "Ana");
		const initial = structuredClone(sourcesFor(p));
		assert.equal(initial.length, 5);
		assert.equal(
			new Set(initial.map((s) => JSON.stringify([s.x, s.y]))).size,
			5,
		);
		assert.deepEqual(
			initial.find((s) => s.resource === "agua"),
			{ resource: "agua", x: 5, y: 9 },
		);
		const grid = terrainFor(p);
		for (const type of types) {
			const { x, y } = initial.find((s) => s.resource === type);
			positions.get(type).add(JSON.stringify([x, y]));
			assert.equal(grid[y][x], "grass");
			assert.ok(
				!p.creatures.some((c) => c.position.x === x && c.position.y === y),
			);
			assert.equal(act(p, { type: "build", building: "casa", x, y }).ok, false);
		}
		simulate(p, 60);
		assert.deepEqual(sourcesFor(p), initial);
		assert.deepEqual(sourcesFor(JSON.parse(JSON.stringify(p))), initial);
	}
	for (const set of positions.values()) assert.ok(set.size > 30);
});

test("soltar um trabalhador nas quatro fontes sorteadas coleta e entrega o recurso correto", () => {
	for (const resource of ["madeira", "pedra", "polen", "cristal"]) {
		const p = newPlayer("entregas", "Ana");
		const c = p.creatures[0];
		p.creatures = [c];
		const { x, y } = sourcesFor(p).find((s) => s.resource === resource);
		const before = p.resources[resource];
		assert.ok(act(p, { type: "walk", creature: c.id, x, y }).ok);
		assert.equal(c.task, resource);
		for (let i = 0; i < 30 && !c.cargo; i++) simulate(p, 1);
		assert.equal(c.cargo?.resource, resource);
		assert.deepEqual(c.position, { x, y });
		assert.equal(p.resources[resource], before);
		simulate(p, 40);
		assert.ok(p.resources[resource] > before);
	}
});

test("cada colônia mantém o relevo e todos os pontos de coleta iniciais têm caminho", () => {
	const layouts = new Set();
	for (let i = 0; i < 100; i++) {
		const p = newPlayer(String(i), "Ana");
		const grid = terrainFor(p);
		assert.deepEqual(grid, terrainFor(newPlayer(p.id, "Bia")));
		layouts.add(JSON.stringify(grid));
		const path = navigation(p).route([p.creatures[0].position]);
		for (const point of [...sourcesFor(p), ...banksFor(p)])
			assert.ok(path(point, 0));
		for (const kind of ["water", "rock"]) {
			const cells = grid.flatMap((row, y) =>
				row.flatMap((tile, x) => (tile === kind ? [{ x, y }] : [])),
			);
			assert.ok(cells.length >= 8);
			const pending = new Set(cells.map(({ x, y }) => `${x},${y}`));
			function visit(pos) {
				if (pending.delete(`${pos.x},${pos.y}`)) neighbors(pos).forEach(visit);
			}
			visit(cells[0]);
			assert.equal(pending.size, 0);
			for (const cell of cells) assert.equal(path(cell, 0), null);
		}
	}
	assert.ok(layouts.size > 90);
});

for (const [resource, tile] of [
	["agua", "water"],
	["pedra", "rock"],
]) {
	test(`${resource} na borda escolhida, entrega e reatribuição automática`, () => {
		const p = newPlayer("margem", "Ana");
		const c = p.creatures[0];
		p.creatures = [c];
		const grid = terrainFor(p);
		const banks = banksFor(p).filter((b) => b.resource === resource);
		assert.ok(banks.length > 1);
		for (const { x, y } of banks) {
			assert.ok(neighbors({ x, y }).some((n) => grid[n.y][n.x] === tile));
			assert.ok(act(p, { type: "walk", creature: c.id, x, y }).ok);
			assert.deepEqual(c.gatherAt, { x, y });
			assert.equal(c.task, resource);
		}
		const before = p.resources[resource];
		for (let i = 0; i < 12 && !c.cargo; i++) simulate(p, 1);
		assert.equal(c.cargo?.resource, resource);
		assert.deepEqual(c.position, c.gatherAt);
		assert.equal(p.resources[resource], before);
		simulate(p, 20);
		assert.ok(p.resources[resource] > before);
		assert.ok(act(p, { type: "assign", creature: c.id, task: resource }).ok);
		assert.equal(c.gatherAt, undefined);
		const fresh = newPlayer(p.id, p.name);
		const worker = fresh.creatures[0];
		const { x, y } = banks[0];
		worker.position = { x, y };
		assert.ok(
			act(fresh, { type: "assign", creature: worker.id, task: resource }).ok,
		);
		simulate(fresh, 1);
		assert.deepEqual(worker.position, { x, y });
		assert.equal(worker.cargo?.resource, resource);
	});
}
