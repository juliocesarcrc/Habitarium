import { toWeight } from "../dist/server/src/catalog.js";
import { reproduction } from "../dist/server/src/reproduction.config.js";
import { request, accountRequest } from "../dist/shared/src/protocol.js";
import { validateCatalog, recipes, rules } from "../dist/server/src/catalog.js";
import { drawSpecies, inherit } from "../dist/server/src/breeding.js";
import { act, settle } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import test from "node:test";
import assert from "node:assert/strict";
import { alleles, recipe, SPECIES } from "../dist/server/src/catalog.js";
import { newPlayer } from "../dist/server/src/game.js";
import { restoreCreatures } from "../dist/server/src/creatures.js";
test("genes do catálogo, atualização sem perda de carga e compatibilidade simétrica", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[0];
	c.cargo = { resource: "agua", amount: 3 };
	delete c.genes;
	assert.ok(restoreCreatures(p.creatures));
	assert.deepEqual(p.creatures[0].genes, SPECIES.lumifox.genes);
	assert.equal(p.creatures[0].cargo.amount, 3);
	assert.ok(alleles.every((a) => a.length > 1));
	assert.equal(recipe("lumifox", "mossling"), recipe("mossling", "lumifox"));
	assert.equal(recipe("lumifox", "aquafin"), undefined);
});

test("ovo reserva vaga e nasce uma vez pelo tempo do servidor", () => {
	const p = newPlayer("1", "Ana");
	const breed = {
		type: "breed",
		first: p.creatures[0].id,
		second: p.creatures[2].id,
	};
	assert.equal(act(p, { ...breed, second: p.creatures[1].id }, 100).ok, false);
	assert.ok(act(p, breed, 100).ok);
	const { id } = p.eggs[0];
	assert.equal(snapshotPlayer(p).eggs[0].species, undefined);
	assert.equal(act(p, breed, 100).ok, false);
	assert.equal(p.resources.agua, 70);
	assert.equal(p.resources.polen, 50);
	const cursor = settle(p, 0, 60099);
	assert.equal(p.creatures.length, 3);
	settle(p, cursor, 60100);
	settle(p, cursor, 60100);
	assert.equal(p.eggs.length, 0);
	assert.equal(p.creatures.filter((c) => c.id === id).length, 1);
});

test("fusao sem receita nao cobra e os genes podem vir de pais diferentes", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	const before = structuredClone(p);
	assert.equal(act(p, { type: "fuse", first: a.id, second: c.id }).ok, false);
	assert.deepEqual(p, before);
	const values = [0, 100, 9999, 100];
	assert.deepEqual(inherit(a, b, () => values.shift()).genes, [
		a.genes[0],
		b.genes[1],
	]);
	const mutated = inherit(a, b, () => 0);
	assert.deepEqual(mutated.mutations, [0, 1]);
	assert.notEqual(mutated.genes[0], a.genes[0]);
	assert.equal(
		drawSpecies(recipe(a.species, b.species), () => 9999),
		"starwhisp",
	);
});

test("recusa pesos negativos, pares impossiveis e soma incorreta", () => {
	assert.doesNotThrow(() => validateCatalog(recipes));
	for (const pair of ["lumifox+lumifox", "abc+mossling", "mossling+lumifox"])
		assert.throws(() => validateCatalog({ [pair]: { mossling: 10000 } }));
	for (const weights of [
		{ abc: 10000 },
		{ mossling: 9999 },
		{ mossling: 10001, lumifox: -1 },
		{},
	])
		assert.throws(() => validateCatalog({ "lumifox+mossling": weights }));
	assert.throws(() => validateCatalog(recipes, { ...rules, mutation: 10001 }));
});

test("sorteio injetado no servidor e comandos sem campos de resultado", () => {
	const p = newPlayer("1", "Ana");
	const pair = { first: p.creatures[0].id, second: p.creatures[1].id };
	for (const type of ["breed", "fuse"]) {
		const envelope = {
			v: 1,
			type: "action",
			commandId: 1,
			action: { type, ...pair },
		};
		for (const schema of [request, accountRequest]) {
			assert.ok(schema.safeParse(envelope).success);
			for (const extra of [
				{ roll: 0 },
				{ species: "starwhisp" },
				{ genes: [] },
				{ readyAt: 1 },
				{ rarity: "Rara" },
			]) {
				assert.equal(
					schema.safeParse({
						...envelope,
						action: { ...envelope.action, ...extra },
					}).success,
					false,
				);
			}
		}
	}
	act(p, { type: "build", building: "laboratorio", x: 0, y: 0 });
	assert.ok(act(p, { ...pair, type: "fuse" }, 100, (n) => n - 1).ok);
	assert.equal(p.creatures.at(-1).species, "starwhisp");
	assert.deepEqual(p.creatures.at(-1).genes, p.creatures[1].genes);
});

test("linhagem preserva pais, custos e resultado do catalogo sem descobrir ovo antecipadamente", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	const parents = [a.id, c.id];
	act(p, { type: "build", building: "casa", x: 0, y: 1 });
	act(p, { type: "build", building: "laboratorio", x: 0, y: 0 });
	act(p, { type: "breed", first: a.id, second: c.id }, 0, () => 0);
	assert.equal(snapshotPlayer(p).discoveries.length, 3);
	act(p, { type: "fuse", first: a.id, second: b.id }, 500, (n) => n - 1);
	const fused = p.creatures[3];
	assert.equal(fused.origin.method, "fuse");
	assert.equal(fused.origin.cost.cristal, 2);
	assert.equal(fused.origin.commandId, 4);
	assert.ok(snapshotPlayer(p).discoveries.includes("starwhisp"));
	settle(p, 0, 60000);
	const newborn = p.creatures[4];
	assert.deepEqual(newborn.origin.parents, parents);
	assert.deepEqual(newborn.origin.cost, rules.eggCost);
	assert.deepEqual(newborn.origin.mutations, [0, 1]);
	assert.equal(newborn.origin.version, rules.version);
	assert.equal(newborn.origin.bornAt, 60000);
	assert.equal(snapshotPlayer(p).discoveries.length, 4);
});

test("nascimento entre ciclos é equivalente em lote e durante reconexões", () => {
	const p = newPlayer("1", "A");
	act(
		p,
		{ type: "breed", first: p.creatures[0].id, second: p.creatures[2].id },
		100,
	);
	const copy = structuredClone(p);
	const cursor = settle(p, 0, 60100);
	settle(p, cursor, 120000);
	settle(copy, 0, 120000);
	assert.deepEqual(copy, p);
});
test("distribuições cobrem cada bilhete e respeitam frequências em 300 mil sorteios", () => {
	for (const weights of Object.values(recipes)) {
		const exact = {},
			sample = {};
		for (let i = 0; i < rules.scale; i++) {
			const species = drawSpecies(weights, () => i);
			exact[species] = (exact[species] ?? 0) + 1;
		}
		assert.deepEqual(exact, weights);
		const count = 100000;
		for (let i = 0; i < count; i++) {
			const species = drawSpecies(weights);
			sample[species] = (sample[species] ?? 0) + 1;
		}
		for (const [species, weight] of Object.entries(weights)) {
			const probability = weight / rules.scale;
			const sigma = Math.sqrt(count * probability * (1 - probability));
			assert.ok(Math.abs(sample[species] - count * probability) < 7 * sigma);
		}
	}
});

test("configuração converte porcentagens e valida duração, custo e XP", () => {
	assert.equal(toWeight(1), 100);
	assert.equal(toWeight(0.2), 20);
	assert.equal(toWeight(0.01), 1);
	assert.equal(toWeight(100), 10000);
	for (const n of [-1, 0.001, 100.01, NaN]) assert.throws(() => toWeight(n));
	for (const patch of [
		{ incubationMs: 0 },
		{ eggCost: { agua: -1 } },
		{ fusionCost: { cristal: 1.5 } },
		{ fusionXp: -2 },
		{ firstSpecies: 10001 },
	])
		assert.throws(() => validateCatalog(recipes, { ...rules, ...patch }));
	const config = snapshotPlayer(newPlayer("1", "Ana")).genetics;
	assert.equal(
		config.rules.incubationMs,
		reproduction.egg.incubationSeconds * 1000,
	);
	assert.equal(config.rules.mutation, toWeight(reproduction.mutationPercent));
	assert.deepEqual(config.fusionCost, reproduction.fusion.cost);
});
