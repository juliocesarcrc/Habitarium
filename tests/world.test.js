import { grant } from "../dist/server/src/economy.js";
import { legacyPlayer } from "./legacy.js";
import { settle } from "../dist/server/src/game.js";
import test from "node:test";
import assert from "node:assert/strict";
import { newPlayer, act } from "../dist/server/src/game.js";
import { snapshotPlayer, placement } from "../dist/server/src/world.js";

test("limites, terreno e colisões não alteram saldos, XP ou ocupação", () => {
	const p = newPlayer("1", "Ana");
	const before = structuredClone(p);
	const build = { type: "build", building: "casa" };
	for (const [x, y] of [
		[-1, 2],
		[0, -1],
		[14, 0],
		[0, 14],
		[0.5, 0],
		[NaN, 0],
		[3, 10],
		[10, 2],
		[6, 6],
	]) {
		assert.equal(act(p, { ...build, x, y }).ok, false);
		assert.deepEqual(p, before);
	}
	const { terrain, sources } = snapshotPlayer(p);
	assert.equal(terrain.length, 14);
	for (let y = 0; y < 14; y++) {
		assert.equal(terrain[y].length, 14);
		for (let x = 0; x < 14; x++) {
			assert.equal(
				!placement(p, { x, y }),
				terrain[y][x] === "grass" &&
					![
						...p.buildings,
						...sources,
						...p.creatures.map((c) => c.position),
					].some((pos) => pos.x === x && pos.y === y),
			);
		}
	}
	assert.ok(act(p, { ...build, x: 13, y: 13 }).ok);
	assert.equal(act(p, { ...build, x: 13, y: 13 }).ok, false);
});
test("construção antiga sobre lago não modifica o terreno de outras colônias", () => {
	const p = newPlayer("1", "Ana");
	p.buildings.push({ type: "casa", level: 1, x: 3, y: 10 });
	assert.equal(snapshotPlayer(p).terrain[10][3], "grass");
	assert.equal(snapshotPlayer(newPlayer("2", "Bia")).terrain[10][3], "water");
});

test("capacidade, recompensa parcial, legado e saldo insuficiente", () => {
	const p = newPlayer("1", "Ana");
	p.resources.madeira = 230;
	p.resources.pedra = 199;
	p.resources.polen = 200;
	assert.ok(grant(p, { madeira: 12, pedra: 6, polen: 3 }));
	assert.equal(p.resources.madeira, 230);
	assert.equal(p.resources.pedra, 200);
	assert.equal(grant(p, { madeira: 12, pedra: 6, polen: 3 }), 0);
	assert.equal(p.xp, 0);
	assert.ok(act(p, { type: "build", building: "deposito", x: 0, y: 0 }).ok);
	assert.equal(snapshotPlayer(p).capacity, 300);
	assert.ok(grant(p, { madeira: 12, pedra: 6, polen: 3 }));
	assert.equal(p.resources.madeira, 217);
	p.resources.cristal = 1;
	const before = structuredClone(p);
	assert.equal(
		act(p, { type: "build", building: "laboratorio", x: 1, y: 0 }).ok,
		false,
	);
	assert.deepEqual(p, before);
});

test("limite por tipo depende do Centro e preserva excedentes sem cobrar", () => {
	const p = newPlayer("1", "Ana");
	for (const [building, { limit }] of Object.entries(snapshotPlayer(p).buildingQuotas)) {
		const q = structuredClone(p);
		for (let i = 0; i < limit; i++)
			assert.ok(act(q, { type: "build", building, x: i, y: 0 }).ok);
		const next = { type: "build", building, x: 3, y: 0 };
		const saved = structuredClone(q);
		assert.match(act(q, next).message, /Limite/);
		assert.deepEqual(q, saved);
		q.level = 2;
		for (const key in q.resources) q.resources[key] = 200;
		if (building === "posto") {
			assert.equal(limit, 1);
			assert.equal(snapshotPlayer(q).buildingQuotas.posto.limit, 1);
			const before = structuredClone(q);
			assert.match(act(q, next).message, /Limite/);
			assert.deepEqual(q, before);
			continue;
		}
		assert.ok(act(q, next).ok, building);
		q.level = 1;
		assert.match(act(q, { ...next, x: 4 }).message, /Limite/);
		assert.equal(snapshotPlayer(q).buildingQuotas[building].count, limit + 1);
	}
});

test("mover, melhorar e remover respeita estoque, terreno e centro", () => {
	const p = newPlayer("1", "A");
	const pos = { x: 1, y: 1 };
	assert.ok(act(p, { ...pos, type: "build", building: "deposito" }).ok);
	for (const type of ["move", "remove", "upgrade"])
		assert.equal(act(p, { type, x: 6, y: 6, toX: 0, toY: 0 }).ok, false);
	for (const [toX, toY] of [
		[6, 6],
		[3, 10],
		[14, 0],
	])
		assert.equal(act(p, { type: "move", ...pos, toX, toY }).ok, false);
	assert.ok(!act(p, { type: "upgrade", ...pos }).ok);
	p.level = 2;
	assert.ok(act(p, { type: "upgrade", ...pos }, 0).ok);
	assert.equal(act(p, { type: "remove", ...pos }).ok, false);
	assert.equal(snapshotPlayer(p).capacity, 300);
	settle(p, 120000, 120000);
	assert.equal(snapshotPlayer(p).capacity, 400);
	assert.equal(p.resources.pedra, 40);
	assert.equal(act(p, { type: "upgrade", ...pos }).ok, false);
	p.resources.pedra = 50;
	assert.ok(!act(p, { type: "upgrade", ...pos }).ok);
	p.level = 3;
	assert.ok(act(p, { type: "upgrade", ...pos }, 0).ok);
	assert.equal(act(p, { type: "remove", ...pos }).ok, false);
	assert.equal(snapshotPlayer(p).capacity, 400);
	settle(p, 120000, 120000);
	assert.equal(p.resources.pedra, 0);
	assert.equal(act(p, { type: "upgrade", ...pos }).ok, false);
	assert.ok(act(p, { type: "move", ...pos, toX: 0, toY: 0 }).ok);
	assert.equal(placement(p, pos), undefined);
	p.resources.agua = 201;
	const remove = { type: "remove", x: 0, y: 0 };
	const reason = snapshotPlayer(p).buildings.find(
		(b) => b.type === "deposito",
	).removalReason;
	assert.match(reason, /estoque excedente/);
	assert.deepEqual(act(p, remove), { ok: false, message: reason });
	p.resources.agua = 200;
	assert.equal(
		snapshotPlayer(p).buildings.find((b) => b.type === "deposito")
			.removalReason,
		null,
	);
	assert.ok(act(p, remove).ok);
	assert.equal(p.buildings.length, 1);
	assert.equal(p.resources.pedra, 0);
});

test("offline preserva fracao, limita tempo, nao duplica nem guarda excesso", () => {
	const p = legacyPlayer("1", "A");
	assert.equal(settle(p, 100, 99), 100);
	assert.equal(settle(p, 100, 1099), 100);
	const last = settle(p, 100, 25600);
	assert.equal(last, 25100);
	assert.equal(p.resources.madeira, 132);
	const now = last + 900000;
	assert.equal(settle(p, last, now), now);
	assert.equal(p.resources.madeira, 200);
	// Entregas rápidas no centro permitem completar os dois estoques.
	assert.equal(p.resources.pedra, 200);
	p.resources.madeira = 10;
	assert.equal(settle(p, now, now), now);
	assert.equal(p.resources.madeira, 10);
});
