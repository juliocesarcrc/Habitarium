import { legacyPlayer as newPlayer } from "./legacy.js";
import { settle } from "../dist/server/src/game.js";
import { housing } from "../dist/server/src/creatures.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import { simulate } from "../dist/server/src/work.js";
import { navigation } from "../dist/server/src/navigation.js";
import { act } from "../dist/server/src/game.js";
import { request } from "../dist/shared/src/protocol.js";
import assert from "node:assert/strict";
import test from "node:test";
import { SPECIES } from "../dist/server/src/game.js";
import {
	individual,
	maxEnergy,
	traits,
	restoreCreatures,
} from "../dist/server/src/creatures.js";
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
		assert.equal(c.energy, maxEnergy(c));
	}
	old[0].energy = 1;
	assert.equal(restoreCreatures(old), false);
	assert.equal(old[0].energy, 1);
	assert.equal(old[2].task, null);
});

test("energia por raridade, nível e genes individuais preserva o saldo salvo", () => {
	const p = newPlayer("1", "Ana");
	for (const [species, levels] of [
		["Musguito", [12, 14, 16]],
		["Brotim", [15, 17, 19]],
		["Azurim", [18, 20, 22]],
		["Ametilo", [22, 24, 26]],
		["Solario", [27, 29, 31]],
	]) {
		const c = individual(species, 0);
		for (const [i, expected] of levels.entries()) {
			c.level = i + 1;
			assert.equal(maxEnergy(c), expected);
		}
	}
	const c = individual("Brotim", 0, "filho", ["luz", "musgo"]);
	assert.equal(c.energy, 16);
	p.creatures = [c];
	assert.deepEqual(snapshotPlayer(p).creatures[0].energyByGene, { affinity: 1, form: 0 });
	c.genes[1] = "raposa";
	c.level = 3;
	c.energy = 11;
	assert.equal(restoreCreatures(p.creatures), false);
	const row = snapshotPlayer(p).creatures[0];
	assert.equal(row.energy, 11);
	assert.equal(row.speed, traits.Brotim.speed);
	assert.deepEqual(row.energyByGene, { affinity: 1, form: 1 });
	assert.equal(row.geneticEnergy, 2);
	assert.equal(row.maxEnergy, 21);
	c.energy = 25;
	assert.equal(restoreCreatures(p.creatures), true);
	assert.equal(c.energy, 21);
	assert.equal(restoreCreatures(p.creatures), false);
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

test("entrega parcial descarta o excedente e mantém a nova tarefa", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	p.resources.madeira = 198;
	simulate(p, 1);
	assert.equal(c.cargo.amount, 6);
	assert.equal(p.resources.madeira, 198);
	assert.ok(act(p, { type: "assign", creature: c.id, task: "agua" }).ok);
	settle(p, 10000, 19000);
	assert.equal(p.resources.madeira, 200);
	assert.equal(c.cargo, null);
	assert.equal(c.task, "agua");
	assert.equal(c.activity, "gathering");
	p.resources.madeira = 190;
	simulate(p, 1);
	assert.equal(p.resources.madeira, 190);
	simulate(p, 6);
	assert.ok(p.resources.agua > 80);
});
test("ordem manual ou arraste descarta carga bloqueada sem perder o destino", () => {
	for (const type of ["assign", "walk"]) {
		const p = newPlayer("1", "Ana"),
			c = p.creatures[0];
		simulate(p, 1);
		p.resources.madeira = 200;
		c.activity = "full";
		const action =
			type === "assign" ? { type, task: "agua" } : { type, x: 5, y: 9 };
		assert.ok(act(p, { ...action, creature: c.id }).ok);
		assert.equal(c.cargo, null);
		assert.equal(c.task, "agua");
		assert.equal(c.activity, "walking");
		if (type === "walk") assert.deepEqual(c.gatherAt, { x: 5, y: 9 });
		simulate(p, 10);
		assert.ok(p.resources.agua > 80);
		assert.equal(p.resources.madeira, 200);
	}
});
test("uma entrega completa o estoque e redireciona os dois trabalhadores no mesmo ciclo", () => {
	const p = newPlayer("1", "Ana");
	const [a, b] = p.creatures;
	p.resources.madeira = 194;
	for (const c of [a, b]) {
		c.task = "madeira";
		c.cargo = { resource: "madeira", amount: 6 };
		c.activity = "carrying";
	}
	settle(p, 0, 9000);
	assert.equal(p.resources.madeira, 200);
	for (const c of [a, b]) {
		assert.equal(c.cargo, null);
		assert.equal(c.task, "polen");
		assert.notEqual(c.activity, "full");
	}
	const offline = structuredClone(p);
	simulate(offline, 15);
	for (let i = 0; i < 15; i++) simulate(p, 1);
	assert.deepEqual(offline, p);
	assert.ok(p.resources.polen > 60);
});
test("estoque cheio respeita pausa e ignora fonte inacessível", () => {
	const p = newPlayer("1", "Ana"),
		[a, b] = p.creatures;
	simulate(p, 1);
	p.resources.madeira = 200;
	p.buildings.push({ x: 6, y: 3, type: "casa", level: 1 });
	assert.ok(act(p, { type: "assign", creature: b.id, task: null }).ok);
	assert.equal(a.cargo, null);
	assert.equal(a.task, "agua");
	assert.equal(b.task, null);
	assert.equal(p.resources.madeira, 200);
});
test("sem espaço a criatura aguarda e retoma quando surge uma alternativa", () => {
	const p = newPlayer("1", "Ana"),
		c = p.creatures[0];
	p.creatures = [c];
	for (const key in p.resources) p.resources[key] = 200;
	c.cargo = { resource: "madeira", amount: 6 };
	simulate(p, 1);
	assert.equal(c.activity, "full");
	assert.equal(c.cargo, null);
	p.resources.cristal = 199;
	p.mine.stock = 0;
	simulate(p, 1);
	assert.equal(c.activity, "full");
	p.mine.stock = 1;
	simulate(p, 1);
	assert.equal(c.task, "cristal");
	assert.notEqual(c.activity, "full");
	c.miningTicks = 1;
	p.resources.cristal = 200;
	p.resources.pedra = 190;
	simulate(p, 1);
	assert.equal(c.task, "pedra");
	assert.equal(c.miningTicks, undefined);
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

test("fusão libera vaga com alojamento cheio e impede reutilizar os pais", () => {
	const p = newPlayer("1", "Ana");
	const fuse = {
		type: "fuse", consumeParents: true,
		first: p.creatures[0].id,
		second: p.creatures[1].id,
	};
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	p.creatures.push(individual("Aquafin", 3));
	assert.equal(p.creatures.length, housing(p.buildings));
	assert.ok(act(p, fuse).ok);
	assert.equal(p.creatures.length, 3);
	assert.ok(!p.creatures.some((c) => [fuse.first, fuse.second].includes(c.id)));
	const before = structuredClone(p);
	assert.equal(act(p, fuse).ok, false);
	assert.deepEqual(p, before);
	assert.ok(act(p, { type: "build", building: "casa", x: 1, y: 0 }).ok);
	assert.equal(housing(p.buildings), 6);
	p.creatures.push(individual("Aquafin", 3), individual("Lumifox", 4));
	assert.equal(act(p, { type: "remove", x: 1, y: 0 }).ok, false);
	p.level = 2;
	assert.ok(act(p, { type: "upgrade", x: 1, y: 0 }, 0).ok);
	settle(p, 120000, 120000);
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
	settle(p, 40000, 42000);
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
test("coleta mostra o tempo restante e o centro credita uma vez após um segundo", () => {
	const p = newPlayer("1", "Ana");
	const timer = () => snapshotPlayer(p).creatures[0].workLeftMs;
	settle(p, 0, 1000);
	assert.equal(timer(), 9000);
	settle(p, 1000, 9000);
	assert.equal(timer(), 1000);
	settle(p, 9000, 10000);
	assert.equal(timer(), undefined);
	assert.equal(p.creatures[0].cargo.amount, 6);
	settle(p, 10000, 11000);
	assert.equal(p.creatures[0].activity, "unloading");
	assert.equal(timer(), 1000);
	const saved = JSON.parse(JSON.stringify(p));
	assert.equal(settle(p, 11000, 11999), 11000);
	assert.equal(p.resources.madeira, 120);
	settle(p, 11000, 12000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(p.creatures[0].cargo, null);
	assert.equal(timer(), undefined);
	settle(saved, 11000, 12000);
	assert.deepEqual(saved, p);
	settle(p, 12000, 12000);
	assert.equal(p.resources.madeira, 126);
});
test("chegar na virada do ciclo não antecipa a entrega no centro", () => {
	const p = newPlayer("1", "Ana"),
		c = p.creatures[0];
	c.position = { x: 3, y: 6 };
	c.cargo = { resource: "madeira", amount: 6 };
	p.workPhase = 9;
	settle(p, 0, 1000);
	assert.equal(c.activity, "unloading");
	assert.equal(p.resources.madeira, 120);
	settle(p, 1000, 2000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(c.energy, 11);
});
function fillOtherResources(p) {
	for (const key in p.resources) {
		if (key !== "cristal") p.resources[key] = 200;
	}
}
test("a contagem da mina soma todos os ciclos e some quando não há reserva", () => {
	const p = newPlayer("1", "Ana"),
		c = p.creatures[0];
	c.position = { x: p.mine.x, y: p.mine.y };
	c.task = "cristal";
	for (let t = 1; t < 30; t++) {
		settle(p, (t - 1) * 1000, t * 1000);
		assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, (30 - t) * 1000);
	}
	fillOtherResources(p);
	p.mine.stock = 0;
	settle(p, 29000, 30000);
	assert.equal(c.activity, "depleted");
	assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, undefined);
});
test("espera na mina recupera energia no ciclo geral e termina com a regeneração", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	c.position = { x: p.mine.x, y: p.mine.y };
	c.task = "cristal";
	c.level = 3;
	c.energy = 2;
	fillOtherResources(p);
	p.mine.stock = 0;
	p.mine.elapsed = 9;
	settle(p, 0, 9000);
	assert.equal(c.activity, "depleted");
	assert.equal(c.energy, 2);
	settle(p, 9000, 10000);
	assert.equal(c.energy, 6);
	settle(p, 10000, 20000);
	assert.equal(c.energy, 10);
	settle(p, 20000, 30000);
	assert.equal(c.activity, "mining");
	assert.equal(c.miningTicks, 1);
	assert.equal(c.energy, 10);
});

test("espera por transporte recupera energia sem bônus durante o carregamento", () => {
	for (const carrier of [true, false]) {
		const p = depotColony();
		const c = carrier ? setCarrier(p, 0, "Aureol") : p.creatures[0];
		const depot = p.buildings.at(-1);
		depot.stock = {};
		c.energy = 3;
		assert.ok(act(p, { type: "assign", creature: c.id, task: "transporte" }).ok);
		simulate(p, 1);
		assert.equal(c.activity, "waiting");
		assert.equal(c.energy, 7);
		depot.stock.madeira = 10;
		p.resources.madeira = 300;
		simulate(p, 5);
		assert.equal(c.energy, maxEnergy(c));
		c.energy = 5;
		p.resources.madeira = 200;
		p.workPhase = 9;
		settle(p, 0, 1000);
		assert.equal(c.activity, "loading");
		assert.equal(c.energy, 5);
	}
});

test("depósito ao lado da fonte descarrega em dois segundos e retoma sem duplicar", () => {
	const p = newPlayer("1", "Ana");
	assert.ok(act(p, { type: "build", building: "deposito", x: 9, y: 5 }).ok);
	simulate(p, 1);
	assert.equal(p.resources.pedra, 65);
	const timer = () => snapshotPlayer(p).creatures[1].workLeftMs;
	assert.equal(timer(), 2000);
	settle(p, 10000, 11000);
	assert.ok(
		act(p, { type: "assign", creature: p.creatures[1].id, task: "agua" }).ok,
	);
	assert.equal(timer(), 1000);
	const saved = JSON.parse(JSON.stringify(p));
	assert.equal(settle(p, 11000, 11999), 11000);
	assert.equal(p.resources.pedra, 65);
	settle(p, 11000, 12000);
	assert.equal(p.resources.pedra, 65);
	assert.deepEqual(p.buildings.at(-1).stock, { pedra: 8 });
	assert.equal(p.creatures[1].cargo, null);
	settle(saved, 11000, 12000);
	assert.deepEqual(saved, p);
	settle(p, 12000, 12000);
	assert.equal(p.resources.pedra, 65);
	assert.deepEqual(p.buildings.at(-1).stock, { pedra: 8 });
});
test("depósito conta dois segundos após o trajeto mesmo na virada de ciclo", () => {
	const p = newPlayer("1", "Ana"),
		c = p.creatures[1];
	assert.ok(act(p, { type: "build", building: "deposito", x: 9, y: 4 }).ok);
	c.position = { x: 9, y: 6 };
	c.cargo = { resource: "pedra", amount: 8 };
	p.workPhase = 9;
	settle(p, 0, 1000);
	assert.deepEqual(c.position, { x: 9, y: 5 });
	assert.equal(snapshotPlayer(p).creatures[1].workLeftMs, 2000);
	settle(p, 1000, 2000);
	assert.equal(p.resources.pedra, 65);
	settle(p, 2000, 3000);
	assert.equal(p.resources.pedra, 65);
	assert.deepEqual(p.buildings.at(-1).stock, { pedra: 8 });
});

test("trajeto longo não acumula ciclos de coleta ou mineração", () => {
	for (const resource of ["madeira", "cristal"]) {
		const p = newPlayer("1", "Ana");
		const c = p.creatures[1];
		p.creatures = [c];
		c.position = { x: 0, y: 0 };
		c.task = resource;
		const target = { x: 13, y: 13 };
		if (resource === "cristal") Object.assign(p.mine, target);
		else p.sites = [{ ...target, resource }];
		const offline = structuredClone(p);
		settle(p, 0, 26000);
		assert.deepEqual(c.position, target);
		const end = resource === "cristal" ? 50000 : 30000;
		assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, end - 26000);
		settle(p, 26000, end - 1000);
		assert.equal(c.cargo, null);
		settle(p, end - 1000, end);
		assert.equal(c.cargo.resource, resource);
		settle(offline, 0, end);
		assert.deepEqual(offline, p);
	}
});

test("retomar uma coleta antiga elimina a espera acumulada de 300 s", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	c.activity = "gathering";
	c.approachTicks = 30;
	assert.equal(restoreCreatures(p.creatures), true);
	assert.ok(!("approachTicks" in c));
	assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, 10000);
});

test("nível reduz o ciclo de coleta e preserva o ritmo ao retomar a colônia", () => {
	for (const [level, seconds] of [
		[1, 10],
		[2, 8],
		[3, 6],
	]) {
		const p = newPlayer("1", "Ana");
		const c = p.creatures[0];
		c.level = level;
		const duration = seconds * 1000;
		const before = settle(p, 0, duration - 1);
		const view = snapshotPlayer(p).creatures[0];
		assert.equal(view.collectionSeconds, seconds);
		assert.equal(view.workLeftMs, 1000);
		assert.equal(c.cargo, null);
		settle(p, before, duration);
		assert.equal(c.cargo.amount, 6 + 2 * (level - 1));
		const offline = structuredClone(p);
		for (let t = duration; t < duration * 2; t += 1000) settle(p, t, t + 1000);
		settle(offline, duration, duration * 2);
		assert.deepEqual(p, offline);
		assert.equal(c.cargo.amount, 6 + 2 * (level - 1));
	}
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
	settle(p, 0, 17999);
	assert.equal(c.cargo, null);
	assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, 1000);
	assert.equal(p.mine.stock, 5);
	settle(p, 17000, 18000);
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
	assert.equal(p.creatures[1].task, "polen");
	assert.equal(p.creatures[1].activity, "carrying");
	assert.equal(p.creatures[1].cargo.resource, "polen");
	assert.equal(p.creatures[0].cargo.resource, "cristal");
	const online = structuredClone(p);
	// Após a troca automática para água, a primeira captura também tem data.
	for (let i = 0; i < 60; i++) settle(online, i * 10000, (i + 1) * 10000);
	const end = settle(p, 0, 600000);
	assert.deepEqual(p, online);
	settle(p, end, 600000);
	assert.deepEqual(p, online);
	assert.equal(
		p.resources.cristal +
			p.mine.stock +
			p.creatures.filter((c) => c.cargo?.resource === "cristal").length,
		14,
	);
});
test("fila da mina alterna a prioridade após salvar e respeita a nova ordem", () => {
	const p = newPlayer("1", "Ana");
	p.mine.stock = 1;
	const [a, b] = p.creatures;
	for (const c of [b, a]) {
		c.position = { x: p.mine.x, y: p.mine.y };
		assert.ok(act(p, { type: "assign", creature: c.id, task: "cristal" }).ok);
	}
	simulate(p, 3);
	assert.equal(b.cargo.resource, "cristal");
	assert.equal(a.task, "polen");
	const saved = JSON.parse(JSON.stringify(p));
	simulate(saved, 9);
	const [first, second] = saved.creatures;
	assert.equal(saved.mine.stock, 1);
	assert.equal(first.activity, "walking");
	assert.equal(first.mineOrder < second.mineOrder, true);
	simulate(saved, 1);
	assert.equal(first.task, "cristal");
	assert.notEqual(second.task, "cristal");
	assert.ok(act(saved, { type: "assign", creature: a.id, task: null }).ok);
	simulate(saved, 2);
	assert.equal(first.task, null);
	assert.equal(second.task, "cristal");
});

test("mina vazia permite coleta temporária sem perder a carga nem a ordem manual", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	p.mine.stock = 0;
	p.resources.polen = 200;
	c.position = { x: 5, y: 9 };
	assert.ok(act(p, { type: "assign", creature: c.id, task: "cristal" }).ok);
	simulate(p, 1);
	assert.equal(c.cargo.resource, "agua");
	const amount = c.cargo.amount;
	p.mine.stock = 1;
	simulate(p, 1);
	assert.equal(p.resources.agua, 80 + amount);
	assert.equal(c.task, "cristal");
	p.mine.stock = 0;
	simulate(p, 1);
	assert.ok(act(p, { type: "assign", creature: c.id, task: "madeira" }).ok);
	p.mine.stock = 1;
	simulate(p, 2);
	assert.equal(c.task, "madeira");
});

test("arraste valida posse, destino, profissão, ninho e campos injetados", () => {
	const p = newPlayer("1", "Ana");
	const breeder = p.creatures[2];
	const walk = { type: "walk", creature: breeder.id, x: 1, y: 1 };
	for (const action of [
		walk,
		{ ...walk, x: -1 },
		{ ...walk, y: 1.5 },
		{ ...walk, trail: [] },
		{ ...walk, speed: 4 },
	])
		assert.equal(
			request.safeParse({ v: 1, type: "action", commandId: 1, action }).success,
			action === walk,
		);
	for (const change of [
		{ y: 14 },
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
	settle(p, 10000, 11000);
	assert.equal(p.resources.madeira, 120);
	assert.equal(c.cargo.amount, 6);
	settle(p, 11000, 12000);
	assert.equal(c.cargo, null);
	assert.equal(p.resources.madeira, 126);
	settle(p, 12000, 19000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(c.cargo, null);
	assert.deepEqual(c.position, { x: 1, y: 4 });
	assert.equal(c.activity, "idle");
	assert.ok(act(p, { ...walk, x: 5, y: 9 }).ok);
	assert.equal(c.task, "agua");
	assert.ok(act(p, { ...walk, x: p.mine.x, y: p.mine.y }).ok);
	assert.equal(c.task, "cristal");
});

function depotColony() {
	const p = newPlayer("1", "Ana");
	for (const c of p.creatures) c.task = null;
	p.buildings.push({
		type: "deposito",
		level: 1,
		x: 9,
		y: 5,
		stock: { madeira: 20 },
	});
	p.creatures[0].position = { x: 9, y: 6 };
	return p;
}
function setCarrier(p, i, species = "Cargol") {
	const c = individual(species, i);
	c.position = p.creatures[i].position;
	p.creatures[i] = c;
	return c;
}
test("Bjorn é um carregador raro e entrega dezesseis unidades por viagem", () => {
	for (const [i, duration] of [2400, 1600, 800].entries()) {
		const p = depotColony();
		const c = setCarrier(p, 0, "Bjorn");
		c.level = i + 1;
		assert.equal(c.role, "carregador");
		assert.equal(SPECIES[c.species].rarity, "Rara");
		assert.deepEqual(c.genes, ["cristal", "besouro"]);
		const before = settle(p, 0, duration - 1);
		assert.equal(c.cargo, null);
		settle(p, before, duration);
		assert.equal(c.cargo.amount, 16);
		settle(p, duration, duration + 2000);
		assert.equal(p.resources.madeira, 136);
	}
});

test("transporte por função e nível, com retirada única e descarga só no centro", () => {
	for (const [role, durations, amount] of [
		["carregador", [3, 2, 1], 12],
		["trabalhador", [10, 8, 6], 6],
	]) {
		for (const [i, seconds] of durations.entries()) {
			const p = depotColony(),
				c = role === "carregador" ? setCarrier(p, 0) : p.creatures[0],
				depot = p.buildings.at(-1);
			c.level = i + 1;
			const creature = c.id;
			const order = { type: "assign", task: "transporte", creature };
			assert.ok(
				request.safeParse({ v: 1, type: "action", commandId: 1, action: order })
					.success,
			);
			assert.ok(act(p, order).ok);
			assert.equal(c.role, role);
			assert.equal(restoreCreatures(p.creatures), false);
			const energy = c.energy;
			const end = seconds * 1000;
			const cursor = settle(p, 0, end - 1);
			assert.equal(depot.stock.madeira, 20);
			if (seconds > 1)
				assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, 1000);
			const copy = JSON.parse(JSON.stringify(p));
			settle(p, cursor, end);
			assert.equal(c.cargo.amount, amount);
			assert.equal(depot.stock.madeira, 20 - amount);
			assert.equal(c.energy, energy - 1);
			assert.equal(p.resources.madeira, 120);
			settle(p, end, end + 1999);
			assert.equal(c.activity, "unloading");
			assert.equal(p.resources.madeira, 120);
			settle(p, end + 1000, end + 2000);
			assert.equal(p.resources.madeira, 120 + amount);
			assert.equal(c.energy, energy - 2);
			settle(copy, cursor, end + 2000);
			assert.deepEqual(copy, p);
		}
	}
});
test("depósito não financia compras e precisa ser esvaziado para remoção", () => {
	const p = depotColony(),
		b = p.buildings.at(-1);
	p.resources.madeira = 24;
	assert.ok(!act(p, { type: "build", building: "casa", x: 1, y: 1 }).ok);
	assert.ok(!act(p, { type: "remove", x: b.x, y: b.y }).ok);
	assert.ok(act(p, { type: "move", x: b.x, y: b.y, toX: 1, toY: 1 }).ok);
	assert.equal(b.stock.madeira, 20);
});
test("disputa pelo último lote, centro cheio e troca de tarefa preservam a carga", () => {
	const p = depotColony(),
		a = setCarrier(p, 0),
		b = setCarrier(p, 1);
	b.position = { ...a.position };
	p.buildings.at(-1).stock.madeira = 9;
	for (const c of [a, b]) {
		assert.equal(c.role, "carregador");
		assert.ok(!act(p, { type: "assign", creature: c.id, task: "agua" }).ok);
	}
	settle(p, 0, 3000);
	assert.equal(a.cargo.amount, 9);
	assert.equal(b.cargo, null);
	assert.equal(b.activity, "waiting");
	p.resources.madeira = 300;
	assert.ok(act(p, { type: "assign", creature: a.id, task: null }).ok);
	settle(p, 3000, 5000);
	assert.equal(a.cargo.amount, 9);
	p.resources.madeira = 298;
	settle(p, 5000, 7000);
	assert.equal(p.resources.madeira, 300);
	assert.equal(a.cargo.amount, 7);
	p.resources.madeira = 270;
	settle(p, 7000, 8000);
	assert.equal(a.cargo, null);
	assert.equal(p.resources.madeira, 277);
});
test("espera com carga e centro cheio recupera energia uma vez por ciclo", () => {
	for (const species of ["Cargol", "Aureol"]) {
		const p = depotColony();
		const c = setCarrier(p, 0, species);
		c.level = 3;
		c.energy = 4;
		settle(p, 0, 1000);
		assert.equal(c.energy, 3);
		p.resources.madeira = 300;
		settle(p, 1000, 10000);
		assert.equal(c.activity, "full");
		assert.equal(c.energy, 7);
		assert.equal(c.cargo.amount, species === "Aureol" ? 18 : 12);
	}
});

test("carregador exausto com carga fracionária retoma após liberar espaço e recarregar", () => {
	const p = depotColony();
	const carrier = setCarrier(p, 0, "Aureol");
	carrier.level = 3;
	carrier.energy = 1;
	const depot = p.buildings.at(-1);
	depot.stock = { pedra: 12 };
	p.resources.pedra = 285;
	settle(p, 0, 600);
	assert.equal(carrier.cargo.phase, 6);
	assert.equal(carrier.energy, 0);
	p.resources.pedra = 300;
	settle(p, 600, 9600);
	assert.equal(carrier.activity, "resting");
	const saved = JSON.parse(JSON.stringify(p));
	const c = saved.creatures[0];
	settle(saved, 9600, 10000);
	assert.equal(c.energy, 4);
	settle(saved, 10000, 30600);
	assert.equal(c.energy, 12);
	assert.equal(c.activity, "resting");
	settle(saved, 30600, 80600);
	assert.equal(c.energy, 31);
	assert.equal(c.activity, "full");
	assert.equal(c.cargo.amount, 12);
	saved.resources.pedra -= 15;
	settle(saved, 80600, 82600);
	assert.equal(c.cargo, null);
	assert.equal(saved.resources.pedra, 297);
	assert.equal(saved.buildings.at(-1).stock.pedra, undefined);
	settle(saved, 82600, 92600);
	assert.equal(saved.resources.pedra, 297);
	assert.equal(c.activity, "waiting");
});

test("transporte devolve material bloqueado e entrega outro após recarregar", () => {
	for (const carrier of [true, false]) {
		const p = depotColony();
		const c = carrier ? setCarrier(p, 0) : p.creatures[0];
		const end = carrier ? 3000 : 10000;
		assert.ok(act(p, { type: "assign", creature: c.id, task: "transporte" }).ok);
		p.buildings.at(-1).stock.pedra = 6;
		const initial = p.resources.pedra;
		settle(p, 0, end);
		assert.equal(c.cargo.resource, "madeira");
		p.resources.madeira = 300;
		const saved = JSON.parse(JSON.stringify(p));
		settle(saved, end, end + 20000);
		assert.equal(saved.resources.pedra, initial + 6);
		assert.equal(saved.resources.madeira, 300);
		assert.deepEqual(saved.buildings.at(-1).stock, { madeira: 20 });
		assert.equal(saved.creatures[0].cargo, null);
	}
});

test("dois carregadores não disputam o último espaço do mesmo material", () => {
	const p = depotColony();
	const a = setCarrier(p, 0);
	const b = setCarrier(p, 1);
	b.position = { ...a.position };
	p.resources.madeira = 299;
	p.buildings.at(-1).stock.pedra = 8;
	settle(p, 0, 3000);
	assert.equal(a.cargo.amount, 1);
	assert.equal(b.cargo, null);
	assert.equal(b.pickup.resource, "pedra");
	settle(p, 3000, 8000);
	assert.deepEqual(p.buildings.at(-1).stock, { madeira: 19 });
	assert.equal(p.resources.madeira, 300);
	assert.equal(b.cargo, null);
});

test("cancelar antes da retirada mantém o material e reinicia a contagem", () => {
	const p = depotColony(),
		c = p.creatures[0];
	const order = (task) => act(p, { type: "assign", creature: c.id, task });
	order("transporte");
	settle(p, 0, 9000);
	order(null);
	order("transporte");
	settle(p, 9000, 10000);
	assert.equal(c.pickup.elapsed, 1);
	assert.equal(p.buildings.at(-1).stock.madeira, 20);
});

test("da coleta ao centro, depósito cheio é ignorado e o transporte só termina no centro", () => {
	const p = depotColony(),
		a = p.creatures[0],
		b = setCarrier(p, 1);
	const depot = p.buildings.at(-1);
	depot.stock.madeira = 100;
	a.cargo = { resource: "madeira", amount: 6 };
	settle(p, 0, 2000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(depot.stock.madeira, 100);
	depot.stock = {};
	a.position = { x: 9, y: 6 };
	a.cargo = { resource: "madeira", amount: 6 };
	b.position = { x: 9, y: 6 };
	assert.equal(b.transport, true);
	settle(p, 2000, 4000);
	assert.equal(depot.stock.madeira, 6);
	assert.equal(p.resources.madeira, 126);
	const copy = structuredClone(p);
	settle(p, 4000, 6000);
	assert.equal(b.cargo.amount, 6);
	assert.deepEqual(depot.stock, {});
	assert.equal(p.resources.madeira, 126);
	for (let t = 6000; t < 10000; t += 1000) settle(p, t, t + 1000);
	settle(copy, 4000, 10000);
	assert.deepEqual(p, copy);
	assert.equal(p.resources.madeira, 132);
});

test("classes são fixas e migração de carregador antigo preserva identidade e carga", () => {
	const p = depotColony(),
		a = p.creatures[0],
		b = setCarrier(p, 1);
	for (const [c, role] of [
		[a, "carregador"],
		[b, "trabalhador"],
	]) {
		const action = { type: "specialize", creature: c.id, role };
		assert.equal(
			request.safeParse({ v: 1, type: "action", commandId: 1, action }).success,
			false,
		);
		assert.equal(act(p, action).ok, false);
		assert.notEqual(c.role, role);
	}
	a.role = "carregador";
	a.level = 3;
	a.task = null;
	a.transport = true;
	a.cargo = { resource: "agua", amount: 8, fromDepot: true };
	const prev = structuredClone(a);
	assert.ok(restoreCreatures(p.creatures));
	assert.deepEqual(a, { ...prev, species: "Cargol" });
	assert.equal(restoreCreatures(p.creatures), false);
});
test("raridade reduz coleta, mineração e carregamento sem antecipar a descarga", () => {
	for (const [rank, id] of [
		"Lumifox",
		"Brotim",
		"Azurim",
		"Ametilo",
		"Solario",
	].entries()) {
		for (const level of [1, 2, 3]) {
			const cycle = (12 - level * 2) * (10 - rank) * 100;
			for (const task of ["madeira", "cristal", "transporte"]) {
				const p = depotColony(),
					c = individual(id, 0);
				p.creatures[0] = c;
				c.level = level;
				if (task === "cristal") c.position = { x: p.mine.x, y: p.mine.y };
				if (task === "transporte") c.position = { x: 9, y: 6 };
				assert.ok(act(p, { type: "assign", task, creature: c.id }).ok);
				const gathering = Math.round(cycle * [100,90,100,95,85][rank] / 10000) * 100;
    const end = task === "transporte" ? cycle : task === "cristal" ? 3 * gathering : gathering;
				const before = settle(p, 0, end - 1);
				assert.equal(c.cargo, null);
				assert.equal(snapshotPlayer(p).creatures[0].workLeftMs, end - before);
				settle(p, before, end);
				assert.ok(c.cargo);
			}
			const p = depotColony(),
				c = setCarrier(
					p,
					0,
					["Cargol", "Trevol", "Marol", "Nebul", "Aureol"][rank],
				);
			c.level = level;
			const end = (4 - level) * (10 - rank) * 100;
			const offline = structuredClone(p);
			let cursor = settle(p, 0, end - 1);
			assert.equal(c.cargo, null);
			cursor = settle(p, cursor, end);
			const load = [12,14,13,17,18][rank];
			assert.equal(c.cargo.amount, load);
			cursor = settle(p, cursor, end + 1999);
			assert.equal(p.resources.madeira, 120);
			settle(p, cursor, end + 2000);
			assert.equal(p.resources.madeira, 120 + load);
			settle(offline, 0, end + 2000);
			assert.deepEqual(offline, p);
		}
	}
});

test("dez minutos offline equivalem a atualizações fracionadas entre classes e raridades", () => {
	const p = depotColony();
	p.buildings.at(-1).stock = { pedra: 100, agua: 75, cristal: 42 };
	p.creatures = [
		individual("Nebul", 0),
		individual("Solario", 1),
		individual("Marol", 2),
		individual("Lumifox", 3),
	];
	p.creatures[0].level = 2;
	p.creatures[1].level = 3;
	p.creatures[2].level = 3;
	const online = structuredClone(p);
	settle(p, 0, 600000);
	let cursor = 0;
	while (cursor < 600000)
		cursor = settle(online, cursor, Math.min(600000, cursor + 1300));
	assert.deepEqual(online, p);
});

test("só a coleta e a entrega concluídas gastam energia, mesmo no último ponto", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	c.energy = 2;
	settle(p, 0, 9000);
	assert.equal(c.energy, 2);
	settle(p, 9000, 10000);
	assert.equal(c.energy, 1);
	settle(p, 10000, 11000);
	assert.equal(c.energy, 1);
	const where = c.position;
	settle(p, 11000, 12000);
	assert.equal(p.resources.madeira, 126);
	assert.equal(c.energy, 0);
	assert.equal(c.activity, "resting");
	assert.deepEqual(c.position, where);
});
test("cabana dobra a recuperação, preserva carga e retoma o trabalho após salvar", () => {
	const p = newPlayer("1", "Ana");
	const site = { x: 1, y: 0 };
	const c = p.creatures[0];
	const walk = { type: "walk", creature: c.id, ...site };
	assert.ok(act(p, { type: "build", building: "cabana", ...site }).ok);
	assert.equal(act(p, walk).ok, false);
	c.energy = 1;
	simulate(p, 1);
	assert.equal(c.activity, "resting");
	assert.equal(c.energy, 0);
	assert.equal(c.cargo.amount, 6);
	const outside = structuredClone(p);
	const where = outside.creatures[0].position;
	simulate(outside, 1);
	assert.deepEqual(outside.creatures[0].position, where);
	assert.equal(outside.creatures[0].energy, 4);
	assert.ok(act(p, walk).ok);
	const saved = JSON.parse(JSON.stringify(p));
	const sleeper = saved.creatures[0];
	simulate(saved, 1);
	assert.deepEqual(sleeper.position, site);
	assert.equal(sleeper.energy, 8);
	assert.equal(sleeper.cargo.amount, 6);
	assert.equal(act(saved, { type: "remove", ...site }).ok, false);
	simulate(saved, 1);
	assert.equal(sleeper.energy, maxEnergy(sleeper));
	settle(saved, 0, 8000);
	assert.equal(saved.resources.madeira, 96);
	assert.equal(sleeper.task, "madeira");
	assert.equal(sleeper.energy, maxEnergy(sleeper) - 1);
	assert.ok(act(saved, { type: "remove", ...site }).ok);
});

test("cabana aceita uma criatura por vez e separa ocupantes de saves antigos", () => {
	const p = newPlayer("1", "Ana");
	const site = { x: 1, y: 0 };
	assert.ok(act(p, { type: "build", building: "cabana", ...site }).ok);
	const [a, b] = p.creatures;
	a.energy = b.energy = 0;
	a.activity = b.activity = "resting";
	const enter = (c) => act(p, { type: "walk", creature: c.id, ...site });
	assert.ok(enter(a).ok);
	const previous = structuredClone(p);
	assert.equal(enter(b).ok, false);
	assert.deepEqual(p, previous);
	previous.creatures[1].position = site;
	simulate(previous, 1);
	assert.equal(previous.creatures[0].energy, 8);
	assert.equal(previous.creatures[1].energy, 4);
	assert.notDeepEqual(previous.creatures[1].position, site);
	simulate(p, 2);
	settle(p, 0, 1000);
	assert.ok(enter(b).ok);
	assert.deepEqual(b.position, site);
});

test("bônus só na coleta e no transporte do material correspondente", () => {
	for (const match of [true, false]) {
		const p = newPlayer("1", "Ana");
		const affinities = match ? ["agua","madeira"] : ["agua"];
		p.creatures[0].affinities = affinities;
		simulate(p, 1);
		assert.equal(p.creatures[0].cargo.amount, match ? 9 : 6);
		for (const carrier of [true, false]) {
			const q = depotColony();
			const c = carrier ? setCarrier(q, 0) : q.creatures[0];
			c.affinities = affinities;
			assert.ok(act(q, {type: "assign", task: "transporte", creature: c.id}).ok);
			settle(q, 0, carrier ? 3000 : 10000);
			const amount = (carrier ? 12 : 6) * (match ? 1.5 : 1);
			assert.equal(c.cargo.amount, amount);
			assert.equal(q.buildings.at(-1).stock.madeira, 20 - amount);
		}
	}
});
test("afinidade rende dois no último cristal sem saldo negativo ou extração dupla", () => {
	for (const stock of [1, 2]) {
		const p = newPlayer("1", "Ana");
		p.mine.stock = stock;
		const [a,b] = p.creatures;
		a.affinities = ["cristal"];
		for (const c of [a,b]) {
			c.position = {x: p.mine.x, y: p.mine.y};
			assert.ok(act(p, {type: "assign", task: "cristal", creature: c.id}).ok);
		}
		simulate(p, 3);
		assert.deepEqual(a.cargo, { resource: "cristal", amount: 2 });
		assert.equal(p.mine.stock, 0);
		assert.notEqual(b.task, "cristal");
		const saved = structuredClone(p);
		simulate(saved, 2);
		assert.equal(saved.resources.cristal, 10);
		assert.equal(saved.mine.stock, 0);
	}
});

test("a última extração exige reserva e respeita afinidade e espaço no centro", () => {
	for (const [stock, affinity, space, expected] of [
		[0, true, 2, 0],
		[1, false, 2, 1],
		[1, true, 1, 1],
		[1, true, 0, 0],
	]) {
		const p = newPlayer("1", "Ana");
		const c = p.creatures[0];
		p.creatures = [c];
		p.mine.stock = stock;
		p.resources.cristal = 200 - space;
		c.position = { x: p.mine.x, y: p.mine.y };
		c.affinities = affinity ? ["cristal"] : [];
		c.task = "cristal";
		simulate(p, 3);
		assert.equal(c.cargo?.resource === "cristal" ? c.cargo.amount : 0, expected);
		assert.equal(p.mine.stock, expected ? 0 : stock);
	}
});
