import assert from "node:assert/strict";
import test from "node:test";
import { act, newPlayer, produce } from "../dist/server/src/game.js";
import {
	snapshotPlayer,
	terrainFor,
	placement,
} from "../dist/server/src/world.js";
import { request } from "../dist/shared/src/protocol.js";
import { navigation } from "../dist/server/src/navigation.js";

const expand = (step) => ({ type: "expand", confirmed: true, step });
const last = (limit) => limit - 1;
function player() {
	const p = newPlayer("expansion", "Ana");
	for (let x = 0; x < 3; x++)
		p.buildings.push({ type: "deposito", x, y: 0, level: 3 });
	p.resources.cristal = 1000;
	p.exchange.seals = 50;
	return p;
}

test("expansão exige confirmação, preço integral e etapa atual", () => {
	const p = player();
	for (const [seals, crystals, action] of [
		[4, 100, expand(1)],
		[5, 99, expand(1)],
		[5, 100, expand(2)],
		[5, 100, { ...expand(1), confirmed: false }],
	]) {
		p.exchange.seals = seals;
		p.resources.cristal = crystals;
		const old = structuredClone(p);
		assert.equal(act(p, action).ok, false);
		assert.deepEqual(p, old);
	}
	const command = { v: 1, type: "action", commandId: 1, action: expand(1) };
	assert.ok(request.safeParse(command).success);
	for (const extra of [
		{ seals: 0 },
		{ confirmed: false },
		{ step: 0 },
		{ sites: [] },
	])
		assert.ok(
			!request.safeParse({ ...command, action: { ...expand(1), ...extra } })
				.success,
		);
	assert.ok(act(p, expand(1), 0, last).ok);
	assert.equal(p.resources.cristal, 0);
	assert.equal(p.exchange.seals, 0);
});

test("seis expansões preservam o mapa e garantem fontes na terceira e sexta", () => {
	const p = player();
	const original = structuredClone(p.sites);
	for (let step = 1; step <= 6; step++) {
		const before = snapshotPlayer(p);
		const n = before.terrain.length;
		assert.equal(before.expansion.seals, step + 4);
		assert.equal(before.expansion.crystals, 90 + step * 10);
		assert.ok(act(p, expand(step), 0, last).ok);
		assert.ok(!act(p, expand(step), 0, last).ok);
		const after = snapshotPlayer(p);
		assert.equal(after.terrain.length, n + 1);
		assert.ok(after.terrain.every((row) => row.length === n + 1));
		assert.deepEqual(
			after.terrain.slice(0, n).map((row) => row.slice(0, n)),
			before.terrain,
		);
		assert.deepEqual(p.sites.slice(0, original.length), original);
		assert.equal(p.sites.length, original.length + Math.floor(step / 3));
		if (step % 3 === 0) {
			const site = p.sites.at(-1);
			assert.equal(site.resource, "cristal");
			assert.equal(Math.max(site.x, site.y), n);
			assert.ok(placement(p, site));
			const worker = p.creatures[0];
			assert.ok(
				act(p, { type: "walk", creature: worker.id, x: site.x, y: site.y }).ok,
			);
			assert.deepEqual(worker.gatherAt, { x: site.x, y: site.y });
		}
	}
	assert.equal(p.exchange.seals, 5);
	assert.equal(p.resources.cristal, 250);
	const restored = snapshotPlayer(JSON.parse(JSON.stringify(p)));
	assert.deepEqual(restored.terrain, terrainFor(p));
	assert.deepEqual(restored.sources, snapshotPlayer(p).sources);
});

test("nova mina usa os mesmos ciclos e a reserva da colônia", () => {
	const p = player();
	for (let step = 1; step <= 3; step++)
		assert.ok(act(p, expand(step), 0, last).ok);
	const { x, y } = p.sites.at(-1);
	const worker = p.creatures[0];
	worker.position = { x, y };
	worker.affinities = [];
	assert.ok(act(p, { type: "walk", creature: worker.id, x, y }).ok);
	produce(p, 2);
	assert.equal(worker.cargo, null);
	assert.equal(p.mine.stock, 5);
	produce(p, 1);
	assert.equal(worker.cargo.amount, 1);
	assert.equal(p.mine.stock, 4);
});

test("relevo pode continuar e a nova borda aceita rotas e construções", () => {
	const p = player();
	for (let step = 1; step <= 2; step++) {
		assert.ok(act(p, expand(step), 0, () => 0).ok);
		const n = 13 + step;
		const grid = terrainFor(p);
		assert.equal(grid[n][0], "rock");
		assert.equal(grid[0][n], "rock");
		assert.ok(placement(p, { x: 0, y: n }));
		assert.equal(p.sites.at(-1).resource, "madeira");
		assert.ok(navigation(p).route([{ x: n, y: 6 }])({ x: 6, y: 7 }, 0));
		assert.ok(act(p, { type: "build", building: "casa", x: n, y: 6 }).ok);
		assert.equal(terrainFor(p)[n][0], "rock");
	}
});
