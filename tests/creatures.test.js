import { settle } from "../dist/server/src/game.js";
import { housing } from "../dist/server/src/creatures.js";
import { simulate } from "../dist/server/src/work.js";
import { navigation } from "../dist/server/src/navigation.js";
import { act } from "../dist/server/src/game.js";
import { request } from "../dist/shared/src/protocol.js";
import assert from "node:assert/strict";
import test from "node:test";
import { newPlayer, SPECIES } from "../dist/server/src/game.js";
import { traits, restoreCreatures } from "../dist/server/src/creatures.js";
test("indivíduos antigos mantêm identidade, profissão e nível na atualização", () => {
	assert.deepEqual(Object.keys(traits).sort(), Object.keys(SPECIES).sort());
	const p = newPlayer("1", "A");
	const old = p.creatures.map(({ id, species, role }) => ({
		id,
		species,
		role,
		level: 3,
	}));
	assert.equal(restoreCreatures(old), true);
	for (const [i, c] of old.entries()) {
		assert.equal(c.id, p.creatures[i].id);
		assert.equal(c.level, 3);
		assert.equal(c.role, p.creatures[i].role);
		assert.equal(c.energy, traits[c.species].energy);
	}
	old[0].energy = 1;
	assert.equal(restoreCreatures(old), false);
	assert.equal(old[0].energy, 1);
	assert.equal(old[2].task, null);
});

test("somente trabalhadores da colonia aceitam tarefas sem valores de recompensa", () => {
	const p = newPlayer("1", "A"),
		other = newPlayer("2", "B");
	const job = { type: "assign", creature: p.creatures[0].id, task: "agua" };
	for (const c of [p.creatures[2], other.creatures[0]])
		assert.equal(act(p, { ...job, creature: c.id }).ok, false);
	for (const action of [
		{ ...job, task: "ouro" },
		{ ...job, task: "cristal", stock: 10 },
		{ ...job, amount: 9 },
	])
		assert.equal(
			request.safeParse({ v: 1, type: "action", commandId: 1, action }).success,
			false,
		);
	assert.ok(act(p, job).ok);
	assert.equal(p.creatures[0].task, "agua");
	assert.ok(act(p, { ...job, task: null }).ok);
	assert.equal(p.creatures[0].activity, "idle");
});

test("rotas contornam construções, água e rocha e respeitam a velocidade", () => {
	const p = newPlayer("1", "A");
	const nav = navigation(p);
	const path = nav.route([{ x: 7, y: 6 }]);
	let pos = { x: 5, y: 6 };
	for (let step = 1; step <= 4; step++) {
		const result = path(pos, 1);
		assert.equal(
			Math.abs(pos.x - result.position.x) + Math.abs(pos.y - result.position.y),
			1,
		);
		assert.notDeepEqual(result.position, { x: 6, y: 6 });
		assert.equal(result.arrived, step === 4);
		pos = result.position;
	}
	assert.equal(path({ x: 3, y: 10 }, 1), null);
	assert.equal(nav.route([{ x: 10, y: 2 }])(pos, 1), null);
	assert.equal(path({ x: -1, y: 0 }, 2), null);
	assert.equal(path({ x: 5, y: 6 }, 2).arrived, false);
	assert.deepEqual(nav.spawn({ x: 6, y: 6 }), { x: 6, y: 5 });
	p.buildings.push(
		{ type: "casa", level: 1, x: 0, y: 1 },
		{ type: "casa", level: 1, x: 1, y: 0 },
	);
	assert.equal(navigation(p).route([{ x: 0, y: 0 }])(pos, 1), null);
});

test("entrega parcial preserva a carga e troca de tarefa respeita o transporte", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	p.resources.madeira = 198;
	simulate(p, 1);
	assert.equal(c.cargo.amount, 6);
	assert.equal(p.resources.madeira, 198);
	assert.ok(act(p, { type: "assign", creature: c.id, task: "agua" }).ok);
	simulate(p, 1);
	assert.equal(p.resources.madeira, 200);
	assert.equal(c.cargo.amount, 4);
	assert.equal(c.activity, "full");
	p.resources.madeira = 190;
	simulate(p, 1);
	assert.equal(p.resources.madeira, 194);
	assert.equal(c.cargo, null);
	simulate(p, 6);
	assert.ok(p.resources.agua > 80);
});
test("sem caminho não há crédito e reabrir a rota retoma a coleta", () => {
	const p = newPlayer("1", "Ana");
	p.buildings.push({ x: 3, y: 6, type: "casa", level: 1 });
	simulate(p, 5);
	assert.equal(p.creatures[0].activity, "blocked");
	assert.equal(p.resources.madeira, 120);
	p.buildings.pop();
	simulate(p, 2);
	assert.equal(p.resources.madeira, 126);
	assert.equal(p.resources.polen, 60);
});

test("alojamento impede fusão sem vaga e remoção de casa ocupada", () => {
	const p = newPlayer("1", "Ana");
	const fuse = {
		type: "fuse",
		first: p.creatures[0].id,
		second: p.creatures[1].id,
	};
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	assert.ok(act(p, fuse).ok);
	const before = structuredClone(p);
	assert.equal(act(p, fuse).ok, false);
	assert.deepEqual(p, before);
	assert.ok(act(p, { type: "build", building: "casa", x: 1, y: 0 }).ok);
	assert.equal(housing(p.buildings), 6);
	assert.ok(act(p, fuse).ok);
	assert.equal(act(p, { type: "remove", x: 1, y: 0 }).ok, false);
	assert.ok(act(p, { type: "upgrade", x: 1, y: 0 }).ok);
	assert.equal(housing(p.buildings), 8);
});
test("descanso conserva carga e pausa permite recuperar energia", () => {
	const p = newPlayer("1", "Ana"),
		worker = p.creatures[0];
	worker.energy = 1;
	simulate(p, 1);
	assert.equal(worker.energy, 0);
	simulate(p, 3);
	assert.equal(worker.activity, "resting");
	assert.equal(worker.cargo.amount, 6);
	assert.equal(p.resources.madeira, 120);
	simulate(p, 1);
	assert.equal(p.resources.madeira, 126);
	act(p, { type: "assign", creature: worker.id, task: null });
	simulate(p, 8);
	assert.equal(worker.activity, "idle");
	assert.equal(worker.energy, 12);
	assert.equal(p.resources.madeira, 126);
});

test("simular 60 ciclos em lote ou individualmente gera o mesmo estado e saldo", () => {
	const online = newPlayer("1", "Ana");
	const offline = structuredClone(online);
	let cursor = 0;
	for (let i = 1; i <= 60; i++) cursor = settle(online, cursor, i * 10000);
	const after = settle(offline, 0, 600000);
	assert.equal(after, cursor);
	assert.deepEqual(offline, online);
	assert.equal(settle(offline, after, 600999), after);
	assert.deepEqual(offline, online);
});
test("um deposito perto da fonte encurta a entrega de pedra", () => {
	const p = newPlayer("1", "Ana");
	assert.ok(act(p, { type: "build", building: "deposito", x: 9, y: 5 }).ok);
	simulate(p, 2);
	assert.equal(p.resources.pedra, 65);
	simulate(p, 1);
	assert.equal(p.resources.pedra, 73);
});

test("mina reservada, extração lenta e entrega após mudança de tarefa", () => {
	const p = newPlayer("1", "Ana"),
		c = p.creatures[0];
	const { x, y } = p.mine;
	assert.ok(!act(p, { type: "build", building: "casa", x, y }).ok);
	c.position = { x, y };
	c.level = 3;
	p.progress.research.push("logistics");
	assert.ok(act(p, { type: "assign", creature: c.id, task: "cristal" }).ok);
	simulate(p, 2);
	assert.equal(c.cargo, null);
	assert.equal(p.mine.stock, 5);
	simulate(p, 1);
	assert.equal(p.mine.stock, 4);
	assert.equal(p.resources.cristal, 8);
	assert.deepEqual(c.cargo, { resource: "cristal", amount: 1 });
	assert.ok(act(p, { type: "assign", creature: c.id, task: null }).ok);
	simulate(p, 3);
	assert.equal(p.resources.cristal, 9);
	assert.equal(c.cargo, null);
	simulate(p, 8);
	assert.equal(p.mine.stock, 4);
	simulate(p, 1);
	assert.equal(p.mine.stock, 5);
});
test("dois mineiros disputam a última unidade, sem duplicar carga ou regeneração offline", () => {
	const p = newPlayer("1", "Ana");
	p.mine.stock = 1;
	for (const c of p.creatures.slice(0, 2)) {
		c.position = { x: p.mine.x, y: p.mine.y };
		act(p, { type: "assign", creature: c.id, task: "cristal" });
	}
	simulate(p, 3);
	assert.equal(p.mine.stock, 0);
	assert.equal(p.creatures[1].activity, "depleted");
	assert.equal(p.creatures.filter((c) => c.cargo).length, 1);
	const online = structuredClone(p);
	for (let i = 0; i < 60; i++) simulate(online, 1);
	const end = settle(p, 0, 600000);
	assert.deepEqual(p, online);
	settle(p, end, 600000);
	assert.deepEqual(p, online);
	assert.equal(
		p.resources.cristal +
			p.mine.stock +
			p.creatures.filter((c) => c.cargo).length,
		14,
	);
});
test("arraste valida posse, destino, profissão, ninho e campos injetados", () => {
	const p = newPlayer("1", "Ana");
	const breeder = p.creatures[2];
	const walk = { type: "walk", creature: breeder.id, x: 1, y: 1 };
	for (const action of [
		walk,
		{ ...walk, x: -1 },
		{ ...walk, y: 14 },
		{ ...walk, trail: [] },
		{ ...walk, speed: 4 },
	])
		assert.equal(
			request.safeParse({ v: 1, type: "action", commandId: 1, action }).success,
			action === walk,
		);
	for (const change of [
		{ creature: newPlayer("2", "Bia").creatures[0].id },
		{ x: 6, y: 6 },
		{ x: 3, y: 10 },
		{ x: 10, y: 2 },
		{ x: 3, y: 6 },
	]) {
		const saved = structuredClone(p);
		assert.ok(!act(p, { ...walk, ...change }).ok);
		assert.deepEqual(p, saved);
	}
	breeder.activity = "nesting";
	assert.ok(!act(p, walk).ok);
	breeder.activity = "idle";
	p.buildings.push(
		{ x: 1, y: 0, type: "casa", level: 1 },
		{ x: 0, y: 1, type: "casa", level: 1 },
	);
	assert.ok(!act(p, { ...walk, x: 0, y: 0 }).ok);
});
test("destino manual é persistente, contorna obstáculos e a retomada coincide com o jogo online", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[2];
	const walk = { type: "walk", creature: c.id, x: 6, y: 4 };
	assert.ok(act(p, walk, 0).ok);
	const saved = JSON.parse(JSON.stringify(p));
	assert.deepEqual(c.position, { x: 6, y: 7 });
	let cursor = settle(p, 0, 1000);
	assert.equal(c.trail.length, 3);
	assert.ok(c.trail.every((t) => t.x !== 6 || t.y !== 6));
	assert.ok(c.destination);
	for (let i = 2; i <= 5; i++) cursor = settle(p, cursor, i * 1000);
	assert.equal(c.destination, undefined);
	assert.deepEqual(c.position, { x: 6, y: 4 });
	settle(saved, 0, 5000);
	assert.deepEqual(saved, p);
	assert.equal(p.resources.madeira, 120);
	assert.equal(p.resources.pedra, 90);
});
test("soltar na fonte atribui coleta e soltar na grama aguarda a entrega pendente", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	const walk = { type: "walk", creature: c.id, x: 3, y: 6 };
	assert.ok(act(p, walk, 0).ok);
	assert.equal(c.task, "madeira");
	settle(p, 0, 10000);
	assert.equal(c.cargo.amount, 6);
	assert.ok(act(p, { ...walk, x: 1, y: 4 }, 10000).ok);
	assert.equal(c.task, null);
	settle(p, 10000, 19000);
	assert.equal(p.resources.madeira, 120);
	assert.equal(c.cargo.amount, 6);
	settle(p, 19000, 30000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(c.cargo, null);
	assert.deepEqual(c.position, { x: 1, y: 4 });
	assert.equal(c.activity, "idle");
	assert.ok(act(p, { ...walk, x: 5, y: 9 }).ok);
	assert.equal(c.task, "agua");
	assert.ok(act(p, { ...walk, x: p.mine.x, y: p.mine.y }).ok);
	assert.equal(c.task, "cristal");
});
