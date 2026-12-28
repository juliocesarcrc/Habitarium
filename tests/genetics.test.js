import { exchangeEggs } from "../dist/server/src/eggExchange.js";
import { commonParentsPercent } from "../dist/server/src/config/egg-probabilities.config.js";
import {
	eggTable,
	commonEggWeights,
	toWeight,
} from "../dist/server/src/catalog.js";
import { reproduction } from "../dist/server/src/config/reproduction.config.js";
import { request, accountRequest } from "../dist/shared/src/protocol.js";
import { fusion } from "../dist/server/src/config/fusion.config.js";
import {
	compileRecipes,
	validateCatalog,
	recipes,
	rules,
} from "../dist/server/src/catalog.js";
import {
	egg,
	eggSpecies,
	hatch,
	finishNests,
	generationMs,
	drawSpecies,
	inherit,
} from "../dist/server/src/breeding.js";
import { act, settle } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import test from "node:test";
import assert from "node:assert/strict";
import { alleles, recipe, SPECIES } from "../dist/server/src/catalog.js";
import { newPlayer as fresh } from "../dist/server/src/game.js";
const nest = { x: 1, y: 2 },
	incubator = { x: 2, y: 2 };
function newPlayer(...args) {
	const p = fresh(...args);
	p.buildings.push(
		{ ...nest, type: "ninho", level: 1 },
		{ ...incubator, type: "incubadora", level: 1 },
	);
	return p;
}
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
	assert.deepEqual(recipe("lumifox", "aquafin"), { cargol: rules.scale });
});

test("ovo reserva vaga e nasce uma vez pelo tempo do servidor", () => {
	const p = newPlayer("1", "Ana");
	const breed = {
		type: "breed",
		...nest,
		first: p.creatures[0].id,
		second: p.creatures[2].id,
	};
	assert.equal(act(p, { ...breed, second: p.creatures[1].id }, 100).ok, false);
	assert.ok(act(p, breed, 100, () => 0).ok);
	assert.equal(p.eggs.length, 0);
	assert.equal(p.nests.length, 1);
	assert.ok(!("egg" in snapshotPlayer(p).nests[0]));
	assert.ok(!act(p, breed, 101).ok);
	settle(p, 100, 60099);
	assert.equal(p.eggs.length, 0);
	settle(p, 60099, 60100);
	const { id } = p.eggs[0];
	assert.equal(snapshotPlayer(p).eggs[0].species, undefined);
	assert.equal(act(p, breed, 100).ok, false);
	assert.equal(p.resources.agua, 70);
	assert.equal(p.resources.polen, 50);
	assert.ok(act(p, { type: "incubate", ...incubator, egg: id }, 60100).ok);
	const cursor = settle(p, 60100, 120099);
	assert.equal(p.creatures.length, 3);
	const bornAt = settle(p, cursor, 120100);
	const child = snapshotPlayer(p).creatures.at(-1);
	assert.equal(child.energy, child.maxEnergy);
	settle(p, bornAt, 120100);
	assert.equal(p.eggs.length, 0);
	assert.equal(p.creatures.filter((c) => c.id === id).length, 1);
});

test("fusao sem receita nao cobra e os genes podem vir de pais diferentes", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	c.species = "crystowl";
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

test("configuração de fusão aceita os pais em qualquer ordem e recusa duplicatas", () => {
	const pair = { "lumifox+aquafin": { cargol: 99.75, bronzim: 0.25 } };
	assert.deepEqual(compileRecipes(pair), {
		"aquafin+lumifox": { cargol: 9975, bronzim: 25 },
	});
	assert.throws(
		() => compileRecipes({ ...pair, "aquafin+lumifox": { cargol: 100 } }),
		/duplicada/,
	);
	assert.throws(
		() => compileRecipes({ "aquafin+lumifox": { cargol: 99 } }),
		/100%/,
	);
	assert.throws(
		() => compileRecipes({ "aquafin+lumifox": { inexistente: 100 } }),
		/inexistente/,
	);
	assert.equal(rules.requiredBuilding, fusion.requiredBuilding);
	assert.equal(rules.fusionXp, fusion.xp);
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
			action: { type, ...pair, ...(type === "breed" ? nest : {}) },
		};
		for (const schema of [request, accountRequest]) {
			assert.ok(schema.safeParse(envelope).success);
			for (const extra of [
				{ roll: 0 },
				{ role: "guerreiro" },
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
	assert.equal(p.creatures.at(-1).role, "guerreiro");
	assert.deepEqual(p.creatures.at(-1).genes, p.creatures[1].genes);
	assert.equal(p.creatures.at(-1).energy, 29);
});

test("linhagem preserva pais, custos e resultado do catalogo sem descobrir ovo antecipadamente", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	const parents = [a.id, c.id];
	act(p, { type: "build", building: "casa", x: 0, y: 1 });
	act(p, { type: "build", building: "laboratorio", x: 0, y: 0 });
	act(p, { type: "breed", ...nest, first: a.id, second: c.id }, 0, () => 0);
	assert.equal(snapshotPlayer(p).discoveries.length, 3);
	act(p, { type: "fuse", first: a.id, second: b.id }, 500, (n) => n - 1);
	const fused = p.creatures[3];
	assert.equal(fused.origin.method, "fuse");
	assert.equal(fused.origin.cost.cristal, 2);
	assert.equal(fused.origin.commandId, 4);
	finishNests(p, 60000);
	assert.ok(
		act(p, { type: "incubate", ...incubator, egg: p.eggs[0].id }, 60000).ok,
	);
	assert.ok(snapshotPlayer(p).discoveries.includes("starwhisp"));
	settle(p, 60000, 120000);
	const newborn = p.creatures[4];
	assert.deepEqual(newborn.origin.parents, parents);
	assert.deepEqual(newborn.origin.cost, rules.eggCost);
	assert.deepEqual(newborn.origin.mutations, [0, 1]);
	assert.equal(newborn.origin.version, rules.version);
	assert.equal(newborn.origin.bornAt, 120000);
	assert.equal(snapshotPlayer(p).discoveries.length, 4);
});

test("nascimento entre ciclos é equivalente em lote e durante reconexões", () => {
	const p = newPlayer("1", "A");
	act(
		p,
		{
			type: "breed",
			...nest,
			first: p.creatures[0].id,
			second: p.creatures[2].id,
		},
		100,
	);
	finishNests(p, 60100);
	assert.ok(
		act(p, { type: "incubate", ...incubator, egg: p.eggs[0].id }, 60100).ok,
	);
	const copy = structuredClone(p);
	const cursor = settle(p, 60000, 120100);
	settle(p, cursor, 180000);
	settle(copy, 60000, 180000);
	assert.deepEqual(copy, p);
});
test("distribuições cobrem cada bilhete e respeitam frequências em 100 mil sorteios por par", () => {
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
			assert.ok(Math.abs(sample[species] - count * probability) <= 7 * sigma);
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
		{ incubationMs: { ...rules.incubationMs, Comum: 0 } },
		{ incubationMs: { ...rules.incubationMs, Rara: 60000 } },
		{ eggCost: { agua: -1 } },
		{ fusionCost: { cristal: 1.5 } },
		{ fusionXp: -2 },
		{ firstSpecies: 10001 },
	])
		assert.throws(() => validateCatalog(recipes, { ...rules, ...patch }));
	const config = snapshotPlayer(newPlayer("1", "Ana")).genetics;
	assert.equal(
		config.rules.incubationMs.Comum,
		reproduction.egg.incubationSeconds.Comum * 1000,
	);
	assert.equal(config.rules.mutation, toWeight(reproduction.mutationPercent));
	assert.deepEqual(config.fusionCost, fusion.cost);
});

test("dois comuns têm as chances exatas nas 10.000 posições do sorteio", () => {
	for (const other of ["aquafin", "lumifox", "mossling"]) {
		const counts = {};
		for (let ticket = 0; ticket < 10000; ticket++) {
			const species = eggSpecies("aquafin", other, (n) =>
				n === rules.eggScale ? ticket * 100 : ticket,
			);
			const rarity = SPECIES[species].rarity;
			counts[rarity] = (counts[rarity] ?? 0) + 1;
			if (rarity === "Comum")
				assert.ok(species === "aquafin" || species === other);
		}
		assert.deepEqual(counts, {
			Comum: 8398,
			Incomum: 1000,
			Rara: 500,
			Épica: 100,
			Lendária: 2,
		});
	}
	for (const [ticket, parent] of [
		[4999, "aquafin"],
		[5000, "lumifox"],
	]) {
		const rolls = [839799, ticket];
		assert.equal(
			eggSpecies("aquafin", "lumifox", () => rolls.shift()),
			parent,
		);
	}
	assert.equal(
		eggSpecies("crystowl", "lumifox", () => 9999),
		"lumifox",
	);
	assert.equal(
		eggSpecies("aquafin", "crystowl", () => 0),
		"aquafin",
	);
});
test("percentuais do par comum rejeitam excesso, negativos e precisão inválida", () => {
	for (const Rara of [90, -1, 0.001, NaN])
		assert.throws(() => commonEggWeights({ ...commonParentsPercent, Rara }));
	assert.equal(
		commonEggWeights({ Incomum: 0, Rara: 0, Épica: 0, Lendária: 100 }).Comum,
		0,
	);
});
test("o resultado épico fica salvo e eclode como Ametilo após dez minutos", () => {
	const p = newPlayer("1", "Ana");
	const [a, , b] = p.creatures;
	assert.ok(
		act(p, { type: "breed", ...nest, first: a.id, second: b.id }, 0, (n) =>
			n === rules.eggScale ? 989800 : 0,
		).ok,
	);
	assert.ok(!("egg" in snapshotPlayer(p).nests[0]));
	const saved = JSON.parse(JSON.stringify(p));
	finishNests(saved, 60000);
	const [e] = snapshotPlayer(saved).eggs;
	assert.equal(e.rarity, "Épica");
	assert.ok(
		act(saved, { type: "incubate", ...incubator, egg: e.id }, 60000).ok,
	);
	hatch(saved, 659999);
	assert.equal(saved.eggs.length, 1);
	hatch(saved, 660000);
	const child = saved.creatures.at(-1);
	assert.equal(child.species, "amethyst");
	assert.equal(child.role, "trabalhador");
	assert.equal(child.origin.version, rules.version);
});
function forceSpecies(species) {
	const rank = rules.eggRanks.indexOf(SPECIES[species].rarity);
	const ticket = rules.eggRanks
		.slice(0, rank)
		.reduce((sum, r) => sum + rules.eggWeights[rank][r], 0);
	const pool = Object.keys(SPECIES).filter(
		(k) => SPECIES[k].rarity === SPECIES[species].rarity,
	);
	return (n) =>
		n === rules.eggScale
			? ticket
			: rank
				? Math.ceil((pool.indexOf(species) * n) / pool.length)
				: 0;
}
test("bônus proporcional, simétrico e exato para todos os pares", () => {
	const ids = ["aquafin", "embercub", "crystowl", "amethyst", "starwhisp"];
	for (const [i, a] of ids.entries())
		for (const [j, b] of ids.entries()) {
			const table = rules.eggWeights[i + j];
			const factor = 100 + 10 * (i + j);
			assert.deepEqual(table, {
				Comum: 1000000 - 1602 * factor,
				Incomum: 1000 * factor,
				Rara: 500 * factor,
				Épica: 100 * factor,
				Lendária: 2 * factor,
			});
			let start = 0;
			for (const [rarity, weight] of Object.entries(table)) {
				for (const ticket of [start, start + weight - 1]) {
					const roll = (n) => (n === rules.eggScale ? ticket : 0);
					assert.equal(SPECIES[eggSpecies(a, b, roll)].rarity, rarity);
				}
				start += weight;
			}
			assert.equal(start, rules.eggScale);
		}
	for (const bonus of [-1, 0.2, NaN, 100])
		assert.throws(() => eggTable(commonParentsPercent, bonus));
	assert.equal(
		eggSpecies("crystowl", "starwhisp", (n) =>
			n === rules.eggScale ? 0 : n - 1,
		),
		"bronzim",
	);
});
test("raridade do ovo segue a espécie e preserva o prazo dos ovos antigos", () => {
	const p = newPlayer("1", "Ana");
	let prior = 0;
	for (const species of [
		"lumifox",
		"embercub",
		"crystowl",
		"amethyst",
		"starwhisp",
	]) {
		p.creatures[0].species = species;
		const a = {
			type: "breed",
			...nest,
			first: p.creatures[0].id,
			second: p.creatures[2].id,
		};
		assert.ok(act(p, a, 100, forceSpecies(species)).ok);
		finishNests(p, p.nests[0].finishesAt);
		const e = p.eggs[0];
		assert.equal(e.rarity, SPECIES[species].rarity);
		assert.equal(e.readyAt, null);
		settle(p, 100, 86400000);
		assert.equal(p.eggs.length, 1);
		const start = { type: "incubate", ...incubator, egg: e.id };
		assert.ok(act(p, start, 86400000).ok);
		assert.equal(act(p, start, 86400001).ok, false);
		assert.equal(e.readyAt, 86400000 + rules.incubationMs[e.rarity]);
		assert.ok(e.readyAt > prior);
		prior = e.readyAt;
		delete e.rarity;
		e.readyAt = 60100;
		const shown = snapshotPlayer(p).eggs[0];
		assert.equal(shown.rarity, SPECIES[species].rarity);
		assert.equal(shown.readyAt, 60100);
		assert.equal(shown.species, undefined);
		assert.equal(shown.genes, undefined);
		p.eggs = [];
	}
});

test("ovo guardado pode ser anunciado, mas anúncio e incubação são mutuamente exclusivos", () => {
	const a = newPlayer("a", "Ana");
	act(
		a,
		{
			type: "breed",
			...nest,
			first: a.creatures[0].id,
			second: a.creatures[2].id,
		},
		0,
	);
	finishNests(a, 60000);
	const offer = { kind: "list", egg: a.eggs[0].id, price: 11, fee: 2 };
	for (const role of ["trabalhador", "reprodutor", "guerreiro"]) {
		a.creatures[0].role = role;
		assert.equal(
			exchangeEggs(a, undefined, { ...offer, egg: a.creatures[0].id }, 1),
			null,
		);
	}
	for (const patch of [
		{ fee: 1 },
		{ price: 0 },
		{ price: 1, fee: 1 },
		{ price: 2.2, fee: 1 },
	]) {
		assert.equal(exchangeEggs(a, undefined, { ...offer, ...patch }, 1), null);
	}
	assert.ok(exchangeEggs(a, undefined, offer, 1));
	assert.equal(exchangeEggs(a, undefined, offer, 1), null);
	const start = { type: "incubate", ...incubator, egg: offer.egg };
	assert.equal(act(a, start, 2).ok, false);
	assert.ok(
		exchangeEggs(
			a,
			undefined,
			{ kind: "cancel", listing: a.exchange.listings[0].id },
			3,
		),
	);
	assert.equal(a.exchange.seals, 0);
	assert.ok(act(a, start, 4).ok);
	assert.equal(exchangeEggs(a, undefined, offer, 5), null);
});
test("compra exige saldo e vaga, desconta a taxa só na venda e preserva o ovo", () => {
	const a = newPlayer("a", "Ana"),
		b = newPlayer("b", "Bia");
	act(
		a,
		{
			type: "breed",
			...nest,
			first: a.creatures[0].id,
			second: a.creatures[2].id,
		},
		0,
	);
	finishNests(a, 60000);
	const egg = structuredClone(a.eggs[0]);
	assert.ok(
		exchangeEggs(
			a,
			undefined,
			{ kind: "list", egg: egg.id, price: 2, fee: 1 },
			1,
		),
	);
	const buy = {
		kind: "buy",
		seller: a.id,
		listing: a.exchange.listings[0].id,
		price: 2,
	};
	assert.equal(exchangeEggs(b, a, buy, 2), null);
	const win = {
		type: "battle",
		encounter: "grove",
		team: b.creatures.map((c) => c.id),
	};
	assert.ok(act(b, win).ok);
	assert.ok(act(b, win).ok);
	settle(b, 0, 86400000);
	assert.equal(b.exchange.seals, 2);
	b.creatures.push(structuredClone(b.creatures[0]));
	assert.equal(exchangeEggs(b, a, buy, 3), null);
	b.creatures.pop();
	assert.equal(exchangeEggs(b, a, { ...buy, price: 1 }, 3), null);
	assert.ok(exchangeEggs(b, a, buy, 4));
	assert.equal(exchangeEggs(b, a, buy, 5), null);
	assert.deepEqual(b.eggs, [egg]);
	assert.equal(a.eggs.length, 0);
	assert.equal(a.exchange.seals, 1);
	assert.equal(b.exchange.seals, 0);
	assert.ok(!act(a, { type: "incubate", ...incubator, egg: egg.id }).ok);
	assert.ok(act(b, { type: "incubate", ...incubator, egg: egg.id }).ok);
});

test("duas estruturas, reprodutores independentes e incubação por célula", () => {
	const p = fresh("1", "Ana");
	const [a, , c] = p.creatures;
	const action = { type: "breed", ...nest, first: a.id, second: c.id };
	assert.ok(!act(p, action).ok);
	const d = { ...structuredClone(c), id: crypto.randomUUID() };
	p.creatures.push(d);
	p.buildings.push({ type: "casa", level: 1, x: 0, y: 0 });
	const next = { x: 2, y: 1 };
	for (const site of [nest, next])
		assert.ok(act(p, { type: "build", building: "ninho", ...site }).ok);
	assert.ok(act(p, { type: "upgrade", ...next }).ok);
	assert.ok(act(p, action, 0, (n) => (n >= rules.scale ? 6000 : n - 1)).ok);
	const saved = structuredClone(p);
	for (const forbidden of [
		{ ...action, ...next },
		{ ...action, second: d.id },
		{ type: "remove", ...nest },
		{ type: "upgrade", ...nest },
		{ type: "move", ...nest, toX: 3, toY: 0 },
		{ type: "battle", team: [c.id], encounter: "grove" },
		{ type: "fuse", first: c.id, second: a.id },
	]) {
		assert.ok(!act(p, forbidden, 1).ok);
		assert.deepEqual(p, saved);
	}
	assert.ok(act(p, { ...action, ...next, second: d.id }, 0).ok);
	assert.ok(!act(p, { type: "remove", x: 0, y: 0 }, 0).ok);
	assert.deepEqual(
		p.nests.map((n) => n.finishesAt),
		[60000, 51000],
	);
	settle(p, 0, 51000);
	assert.equal(p.eggs.length, 1);
	assert.equal(c.activity, "nesting");
	assert.deepEqual(c.position, nest);
	assert.equal(d.activity, "idle");
	settle(p, 50000, 60000);
	assert.equal(p.eggs.length, 2);
	const incubate = { type: "incubate", ...incubator, egg: p.eggs[1].id };
	assert.ok(!act(p, incubate, 60000).ok);
	assert.ok(
		act(p, { type: "build", building: "incubadora", ...incubator }, 60000).ok,
	);
	assert.ok(act(p, incubate, 60000).ok);
	assert.ok(!act(p, { ...incubate, egg: p.eggs[0].id }, 60000).ok);
	assert.ok(!act(p, { type: "remove", ...incubator }, 60000).ok);
	settle(p, 60000, 120000);
	assert.equal(p.creatures.at(-1).id, incubate.egg);
	assert.equal(p.creatures.at(-1).role, "reprodutor");
	assert.ok(act(p, { ...incubate, egg: p.eggs[0].id }, 120000).ok);
});
test("classe por espécie em ovos antigos, novos e indivíduos salvos", () => {
	const roles = {
		cargol: "carregador",
		bronzim: "guerreiro",
		brotim: "trabalhador",
		folina: "reprodutor",
		trevol: "carregador",
		azurim: "trabalhador",
		zafiro: "guerreiro",
		marol: "carregador",
		bjorn: "carregador",
		violeta: "reprodutor",
		noctis: "guerreiro",
		nebul: "carregador",
		solario: "trabalhador",
		aurora: "reprodutor",
		aureol: "carregador",
		lumifox: "trabalhador",
		mossling: "trabalhador",
		aquafin: "reprodutor",
		crystowl: "reprodutor",
		embercub: "guerreiro",
		amethyst: "trabalhador",
		starwhisp: "guerreiro",
	};
	assert.deepEqual(rules.fixedRoles, roles);
	for (const species of Object.keys(SPECIES)) {
		const p = newPlayer("1", "Ana");
		const wrong =
			roles[species] === "trabalhador" ? "guerreiro" : "trabalhador";
		const e = egg(
			{ ...p.creatures[0], species },
			p.creatures[2],
			0,
			1,
			forceSpecies(species),
		);
		p.eggs.push(
			{ ...e, readyAt: 100, version: 2, role: wrong },
			{ ...e, id: "new", readyAt: 100 },
		);
		hatch(p, 100);
		assert.equal(p.creatures.length, 5);
		for (const c of p.creatures.slice(3)) {
			assert.equal(c.role, roles[species]);
			const saved = structuredClone(c);
			c.role = wrong;
			assert.ok(restoreCreatures([c]));
			assert.equal(c.role, roles[species]);
			assert.equal(c.id, saved.id);
			assert.deepEqual(c.genes, saved.genes);
			assert.deepEqual(c.origin, saved.origin);
			assert.equal(restoreCreatures([c]), false);
		}
	}
	assert.throws(() => validateCatalog(recipes, { ...rules, fixedRoles: {} }));
	assert.throws(() =>
		validateCatalog(recipes, {
			...rules,
			fixedRoles: { ...roles, aquafin: "invalida" },
		}),
	);
});
test("reclassificação mantém o ninho ocupado e permite entregar a carga anterior uma vez", () => {
	const p = newPlayer("1", "Ana");
	const [a, , c] = p.creatures;
	Object.assign(a, { role: "reprodutor", activity: "nesting", task: null });
	Object.assign(c, {
		role: "trabalhador",
		task: "cristal",
		miningTicks: 2,
		cargo: { resource: "cristal", amount: 1 },
	});
	assert.ok(restoreCreatures(p.creatures));
	assert.equal(a.activity, "nesting");
	assert.ok(!act(p, { type: "assign", creature: a.id, task: "agua" }).ok);
	assert.equal(c.task, null);
	assert.equal(c.miningTicks, undefined);
	const before = p.resources.cristal;
	settle(p, 0, 60000);
	assert.equal(p.resources.cristal, before + 1);
	assert.equal(c.cargo, null);
	assert.equal(c.activity, "idle");
});
test("tempo pela raridade dos dois pais", () => {
	assert.equal(generationMs("starwhisp", "lumifox", 3), 33600);
	assert.equal(generationMs("lumifox", "starwhisp", 3), 33600);
});

test("fusão de Aquafin com Lumifox cria carregador e preserva as classes dos pais", () => {
	const p = newPlayer("1", "Ana"),
		[a, , b] = p.creatures;
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	assert.ok(act(p, { type: "fuse", first: b.id, second: a.id }).ok);
	const child = p.creatures.at(-1);
	assert.equal(child.species, "cargol");
	assert.equal(child.role, "carregador");
	assert.equal(child.transport, true);
	assert.equal(a.role, "trabalhador");
	assert.equal(b.role, "reprodutor");
});
test("geração acelera por raridade e preserva o desconto do ninho", () => {
	for (const [i, id] of [
		"aquafin",
		"folina",
		"crystowl",
		"violeta",
		"aurora",
	].entries()) {
		assert.equal(generationMs(id, id, 1), 60000 - 6000 * i);
		assert.equal(generationMs(id, id, 3), 42000 - 4200 * i);
	}
});
