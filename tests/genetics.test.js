import { drawIVs } from "../dist/server/src/individualValues.js";
import { fighter } from "../dist/server/src/combat.js";
import { drawAffinities } from "../dist/server/src/affinities.js";
import { exchangeEggs } from "../dist/server/src/eggExchange.js";
import { commonParentsPercent } from "../dist/server/src/config/egg-probabilities.config.js";
import {
	fusionWeights,
	fusionTable,
	eggTable,
	commonEggWeights,
	toWeight,
} from "../dist/server/src/catalog.js";
import { reproduction } from "../dist/server/src/config/reproduction.config.js";
import { request, accountRequest } from "../dist/shared/src/protocol.js";
import { fusion } from "../dist/server/src/config/fusion.config.js";
import {
	validateCatalog,
	rules,
} from "../dist/server/src/catalog.js";
import {
	egg,
	eggSpecies,
	hatch,
	finishNests,
	generationMs,
	fusionSpecies,
	inherit,
} from "../dist/server/src/breeding.js";
import { act, settle } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import test from "node:test";
import assert from "node:assert/strict";
import { alleles, SPECIES } from "../dist/server/src/catalog.js";
import { newPlayer as fresh } from "../dist/server/src/game.js";
test("cada atributo herda inclusive zero, com novo sorteio a partir de 75%", () => {
	const a = { ivs: { hp: 4, attack: 0, armor: 1, speed: 0, energy: 0 } };
	const b = { ivs: { hp: 1, attack: 2, armor: 0, speed: 1, energy: 1 } };
	const rolls = [74, 49, 0, 50, 74, 50, 0, 0, 75, 0, 0];
	assert.deepEqual(drawIVs(() => rolls.shift(), [a, b]),
		{ hp: 4, attack: 2, armor: 0, speed: 0, energy: 1 });
	assert.equal(rolls.length, 0);
	assert.deepEqual(drawIVs(() => 0, [{}, {}]), drawIVs(() => 0));
});

test("bônus persistem, afetam combate, deslocamento e energia sem acelerar a coleta", () => {
	const p = fresh("1", "Ana", () => 0);
	const c = p.creatures[2];
	const base = { ...c };
	delete base.ivs;
	const normal = fighter(base);
	const legacy = egg(c, p.creatures[0], 0, 1, () => 0);
	delete legacy.ivs;
	legacy.readyAt = 1;
	p.eggs.push(legacy);
	hatch(p, 1);
	assert.equal(p.creatures.at(-1).ivs, undefined);
	const boosted = fighter(c);
	assert.equal(boosted.hp, normal.hp + 1);
	assert.equal(boosted.maxHp, boosted.hp);
	assert.equal(boosted.attack, normal.attack + 1);
	assert.equal(boosted.armor, normal.armor + 1);
	const saved = JSON.parse(JSON.stringify(p));
	assert.equal(restoreCreatures(saved.creatures), false);
	const row = snapshotPlayer(saved).creatures[2];
	assert.deepEqual(row.ivs, c.ivs);
	assert.equal(row.maxEnergy, 13);
	assert.equal(row.energy, 13);
	assert.equal(row.speed, 3);
	assert.equal(snapshotPlayer(saved).creatures[0].collectionSeconds, 10);
	assert.ok(act(saved, { type: "walk", creature: c.id, x: 6, y: 4 }, 0).ok);
	settle(saved, 0, 1000);
	assert.equal(saved.creatures[2].trail.length, 4);
});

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
	assert.deepEqual(p.creatures[0].genes, SPECIES.Lumifox.genes);
	assert.equal(p.creatures[0].cargo.amount, 3);
	assert.ok(alleles.every((a) => a.length > 1));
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
	assert.equal(snapshotPlayer(p).eggs[0].ivs, undefined);
	const storedIVs = structuredClone(p.eggs[0].ivs);
	assert.deepEqual(storedIVs, p.creatures[0].ivs);
	assert.equal(act(p, breed, 100).ok, false);
	assert.equal(p.resources.agua, 70);
	assert.equal(p.resources.polen, 51);
	assert.ok(act(p, { type: "incubate", ...incubator, egg: id }, 60100).ok);
	const cursor = settle(p, 60100, 120099);
	assert.equal(p.creatures.length, 3);
	const bornAt = settle(p, cursor, 120100);
	const child = snapshotPlayer(p).creatures.at(-1);
	assert.equal(child.energy, child.maxEnergy);
	assert.deepEqual(child.ivs, storedIVs);
	settle(p, bornAt, 120100);
	assert.equal(p.eggs.length, 0);
	assert.equal(p.creatures.filter((c) => c.id === id).length, 1);
});

test("fusao sem receita consome os pais e os genes podem vir de pais diferentes", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	c.species = "Cristalume";
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	const before = structuredClone(p);
	assert.ok(act(p, { type: "fuse", consumeParents: true, first: a.id, second: c.id }, 100, (n) => n - 1).ok);
	assert.equal(p.creatures.length, 2);
	assert.equal(p.creatures[0].id, b.id);
	assert.equal(SPECIES[p.creatures[1].species].rarity, "Lendária");
	assert.deepEqual(p.creatures[1].origin.parents, [a.id, c.id]);
	for (const [key, cost] of Object.entries(fusion.cost))
		assert.equal(p.resources[key], before.resources[key] - cost);
	const values = [0, 100, 9999, 100];
	assert.deepEqual(inherit(a, b, () => values.shift()).genes, [
		a.genes[0],
		b.genes[1],
	]);
	const mutated = inherit(a, b, () => 0);
	assert.deepEqual(mutated.mutations, [0, 1]);
	assert.notEqual(mutated.genes[0], a.genes[0]);

});

test("o mesmo sorteio vale para antigos pares específicos e dois indivíduos da mesma espécie", () => {
	for (const second of ["Aquafin", "Lumifox", "Musguito"]) {
		const p = newPlayer("1", "Ana");
		const [a, b] = p.creatures;
		b.species = second;
		b.role = rules.fixedRoles[second];
		assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
		const action = { type: "fuse", consumeParents: true, first: a.id, second: b.id };
		assert.equal(act(p, { ...action, second: a.id }).ok, false);
		assert.ok(act(p, action, 1, () => 0).ok);
		assert.equal(p.creatures.at(-1).species, "Lumifox");
	}
});

test("fusão sem receita respeita todas as faixas e inclui cada espécie uma vez por faixa", () => {
	assert.throws(() => fusionWeights({ ...fusion.rarityPercent[0], Comum: 29 }), /100%/);
	assert.throws(() => fusionTable(fusion.rarityPercent.slice(1)));
	assert.deepEqual(rules.fusionWeights, fusionTable(fusion.rarityPercent));
	let ticket = 0;
	for (const [rarity, percent] of Object.entries(fusion.rarityPercent[0])) {
		const ids = Object.keys(SPECIES).filter((id) => SPECIES[id].rarity === rarity);
		const end = ticket + percent * 100;
		for (; ticket < end; ticket++) {
			const result = fusionSpecies("Lumifox", "Aquafin", (limit) => limit === rules.scale ? ticket : 0);
			assert.equal(SPECIES[result].rarity, rarity);
		}
		for (const [index, id] of ids.entries()) {
			assert.equal(fusionSpecies("Lumifox", "Aquafin", (limit) => {
				if (limit === rules.scale) return end - 1;
				assert.equal(limit, ids.length);
				return index;
			}), id);
		}
	}
	assert.equal(ticket, rules.scale);
});

test("as duas raridades determinam as chances em todas as ordens", () => {
	const ids = ["Lumifox", "Brasecub", "Bjorn", "Nebul", "Aureol"];
	let previous = 0;
	for (const weights of rules.fusionWeights) {
		const high = weights.Rara + weights.Épica + weights.Lendária;
		assert.ok(high > previous);
		previous = high;
	}
	for (const [i, a] of ids.entries()) {
		for (const [j, b] of ids.entries()) {
			const counts = Object.fromEntries(rules.eggRanks.map((r) => [r, 0]));
			for (let ticket = 0; ticket < rules.scale; ticket++) {
				const id = fusionSpecies(a, b, (n) => n === rules.scale ? ticket : 0);
				counts[SPECIES[id].rarity]++;
			}
			assert.deepEqual(counts, rules.fusionWeights[i + j]);
		}
	}
});

test("configuração de fusão recusa probabilidades inválidas", () => {
	for (const Comum of [-1, 100.01, 0.001, NaN, undefined])
		assert.throws(() => fusionWeights({ ...fusion.rarityPercent[0], Comum }));
	assert.equal(rules.requiredBuilding, fusion.requiredBuilding);
	assert.equal(rules.fusionXp, fusion.xp);
});
test("recusa mutação inválida", () => {
	assert.throws(() => validateCatalog({ ...rules, mutation: 10001 }));
});

test("sorteio injetado no servidor e comandos sem campos de resultado", () => {
	const p = newPlayer("1", "Ana");
	const pair = { first: p.creatures[0].id, second: p.creatures[1].id };
	const secondGenes = [...p.creatures[1].genes];
	for (const type of ["breed", "fuse"]) {
		const envelope = {
			v: 1,
			type: "action",
			commandId: 1,
			action: { type, ...pair, ...(type === "breed" ? nest : { consumeParents: true }) },
		};
		for (const schema of [request, accountRequest]) {
			assert.ok(schema.safeParse(envelope).success);
			if (type === "fuse") assert.equal(schema.safeParse({ ...envelope, action: {type, ...pair} }).success, false);
			for (const extra of [
				{ roll: 0 },
				{ role: "guerreiro" },
				{ species: "Estelisco" },
				{ genes: [] },
				{ ivs: { hp: 99 } },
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
	assert.equal(p.creatures.at(-1).species, "Aureol");
	assert.equal(p.creatures.at(-1).role, "carregador");
	assert.deepEqual(p.creatures.at(-1).genes, secondGenes);
	assert.equal(p.creatures.at(-1).energy, 28);
	assert.deepEqual(p.creatures.at(-1).ivs, { hp: 0, attack: 0, armor: 0, speed: 0, energy: 0 });
});

test("linhagem preserva pais, custos e resultado do catalogo sem descobrir ovo antecipadamente", () => {
	const p = newPlayer("1", "Ana");
	const [a, b, c] = p.creatures;
	const parents = [a.id, c.id];
	act(p, { type: "build", building: "casa", x: 0, y: 1 });
	act(p, { type: "build", building: "laboratorio", x: 0, y: 0 });
	act(p, { type: "breed", ...nest, first: a.id, second: c.id }, 0, () => 0);
	assert.equal(snapshotPlayer(p).discoveries.length, 3);
	act(p, { type: "fuse", consumeParents: true, first: a.id, second: b.id }, 500, (n) => n - 1);
	const fused = p.creatures.at(-1);
	assert.equal(fused.origin.method, "fuse");
	assert.equal(fused.origin.cost.cristal, 2);
	assert.equal(fused.origin.commandId, 4);
	finishNests(p, 60000);
	assert.ok(
		act(p, { type: "incubate", ...incubator, egg: p.eggs[0].id }, 60000).ok,
	);
	assert.ok(snapshotPlayer(p).discoveries.includes("Aureol"));
	settle(p, 60000, 120000);
	const newborn = p.creatures.at(-1);
	assert.deepEqual(newborn.origin.parents, parents);
	assert.deepEqual(newborn.origin.cost, { ...rules.eggCost, polen: 9 });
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
		{ fusionInheritance: 101 },
		{ firstSpecies: 10001 },
	])
		assert.throws(() => validateCatalog({ ...rules, ...patch }));
	const config = snapshotPlayer(newPlayer("1", "Ana")).genetics;
	assert.equal(
		config.rules.incubationMs.Comum,
		reproduction.egg.incubationSeconds.Comum * 1000,
	);
	assert.equal(config.rules.mutation, toWeight(reproduction.mutationPercent));
	assert.deepEqual(config.fusionCost, fusion.cost);
});

test("dois comuns têm as chances exatas nas 10.000 posições do sorteio", () => {
	for (const other of ["Aquafin", "Lumifox", "Musguito"]) {
		const counts = {};
		for (let ticket = 0; ticket < 10000; ticket++) {
			const species = eggSpecies("Aquafin", other, (n) =>
				n === rules.eggScale ? ticket * 100 : ticket % n,
			);
			const rarity = SPECIES[species].rarity;
			counts[rarity] = (counts[rarity] ?? 0) + 1;
			if (rarity === "Comum")
				assert.ok(species === "Aquafin" || species === other);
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
		[4999, "Aquafin"],
		[5000, "Lumifox"],
	]) {
		const rolls = [839799, ticket];
		assert.equal(
			eggSpecies("Aquafin", "Lumifox", () => rolls.shift()),
			parent,
		);
	}
	assert.equal(
		eggSpecies("Cristalume", "Lumifox", () => 9999),
		"Lumifox",
	);
	assert.equal(
		eggSpecies("Aquafin", "Cristalume", () => 0),
		"Aquafin",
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
	assert.equal(child.species, "Ametilo");
	assert.equal(child.role, "trabalhador");
	assert.equal(child.origin.version, rules.version);
});
test("ovos raros oferecem uma posição por espécie, incluindo Folhácero", () => {
	const rare = Object.keys(SPECIES).filter((id) => SPECIES[id].rarity === "Rara");
	assert.ok(rare.includes("Bruce"));
	assert.ok(rare.includes("Folhacero"));
	const weights = rules.eggWeights[0];
	const results = rare.map((_, index) =>
		eggSpecies("Aquafin", "Lumifox", (limit) => {
			if (limit === rules.eggScale) return weights.Comum + weights.Incomum;
			assert.equal(limit, rare.length);
			return index;
		}),
	);
	assert.deepEqual(results, rare);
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
				? Math.min(n - 1, Math.ceil((pool.indexOf(species) * n) / pool.length))
				: 0;
}
test("bônus proporcional, simétrico e exato para todos os pares", () => {
	const ids = ["Aquafin", "Brasecub", "Cristalume", "Ametilo", "Estelisco"];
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
		eggSpecies("Cristalume", "Estelisco", (n) =>
			n === rules.eggScale ? 0 : n - 1,
		),
		"Bronzim",
	);
});
test("raridade do ovo segue a espécie e preserva o prazo dos ovos antigos", () => {
	const p = newPlayer("1", "Ana");
	let prior = 0;
	for (const species of [
		"Lumifox",
		"Brasecub",
		"Cristalume",
		"Ametilo",
		"Estelisco",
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
	const offer = { kind: "list", hours: 24, egg: a.eggs[0].id, price: 11, fee: 2 };
	for (const role of ["trabalhador", "reprodutor", "guerreiro"]) {
		a.creatures[0].role = role;
		assert.equal(
			exchangeEggs(a, undefined, { ...offer, egg: a.creatures[0].id }, 1),
			null,
		);
	}
	for (const patch of [
		{ hours: 12 },
		{ hours: 25 },
		{ hours: 180 },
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
test("o prazo fixa a taxa e libera o ovo sem custo no instante do vencimento", () => {
	const seller = newPlayer("a", "Ana"), buyer = newPlayer("b", "Bia");
	const stored = egg(seller.creatures[0], seller.creatures[2], 0, 1, () => 0);
	seller.eggs.push(stored);
	buyer.exchange.seals = 100;
	for (let hours = 24; hours <= 168; hours += 12) {
		const fee = 10 + (hours - 24) / 12;
		const offer = { kind: "list", egg: stored.id, price: 100, hours, fee };
		const start = hours * 3600000;
		assert.equal(exchangeEggs(seller, undefined, { ...offer, fee: fee - 1 }, start), null);
		assert.ok(exchangeEggs(seller, undefined, offer, start));
		const [item] = seller.exchange.listings;
		assert.equal(item.expiresAt, start + hours * 3600000);
		const buy = { kind: "buy", listing: item.id, seller: seller.id, price: 100 };
		const copy = structuredClone(seller);
		assert.ok(exchangeEggs(structuredClone(buyer), copy, buy, item.expiresAt - 1));
		assert.equal(copy.exchange.seals, 100 - fee);
		assert.equal(exchangeEggs(buyer, seller, buy, item.expiresAt), null);
		assert.equal(buyer.exchange.seals, 100);
		assert.equal(seller.exchange.seals, 0);
		assert.deepEqual(seller.exchange.listings, []);
		assert.deepEqual(seller.exchange.history, []);
		assert.deepEqual(seller.eggs, [stored]);
	}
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
			{ kind: "list", hours: 24, egg: egg.id, price: 2, fee: 1 },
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
	assert.ok(egg.ivs);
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
	p.level = 2;
	assert.ok(act(p, { type: "upgrade", ...next }, 0).ok);
	settle(p, 120000, 120000);
	assert.ok(act(p, action, 0, (n) => (n >= rules.scale ? 6000 : n - 1)).ok);
	const saved = structuredClone(p);
	for (const forbidden of [
		{ ...action, ...next },
		{ ...action, second: d.id },
		{ type: "remove", ...nest },
		{ type: "upgrade", ...nest },
		{ type: "move", ...nest, toX: 3, toY: 0 },
		{ type: "battle", team: [c.id], encounter: "grove" },
		{ type: "fuse", consumeParents: true, first: c.id, second: a.id },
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
		Cargol: "carregador",
		Bronzim: "guerreiro",
		Brotim: "trabalhador",
		Folina: "reprodutor",
		Trevol: "carregador",
		Azurim: "trabalhador",
		Zafiro: "guerreiro",
		Bruce: "guerreiro",
		Folhacero: "guerreiro",
		Marol: "carregador",
		Bjorn: "carregador",
		Violeta: "reprodutor",
		Noctis: "guerreiro",
		Nebul: "carregador",
		Solario: "trabalhador",
		Aurora: "reprodutor",
		Aureol: "carregador",
		Lumifox: "trabalhador",
		Musguito: "trabalhador",
		Aquafin: "reprodutor",
		Cristalume: "reprodutor",
		Brasecub: "guerreiro",
		Ametilo: "trabalhador",
		Estelisco: "guerreiro",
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
	assert.throws(() => validateCatalog({ ...rules, fixedRoles: {} }));
	assert.throws(() =>
		validateCatalog({
			...rules,
			fixedRoles: { ...roles, Aquafin: "invalida" },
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
	assert.equal(generationMs("Estelisco", "Lumifox", 3), 33600);
	assert.equal(generationMs("Lumifox", "Estelisco", 3), 33600);
});

test("fusão pode sortear um carregador e consome os pais", () => {
	const p = newPlayer("1", "Ana"),
		[a, , b] = p.creatures;
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 0, y: 0 }).ok);
	assert.ok(act(p, { type: "fuse", consumeParents: true, first: b.id, second: a.id }, 1, n => n === 5 ? 3 : 0).ok);
	const child = p.creatures.at(-1);
	assert.equal(child.species, "Cargol");
	assert.equal(child.role, "carregador");
	assert.equal(child.transport, true);
	assert.ok(!p.creatures.includes(a) && !p.creatures.includes(b));
	assert.deepEqual(child.origin.parentSpecies, ["Aquafin", "Lumifox"]);
});
test("geração acelera por raridade e preserva o desconto do ninho", () => {
	for (const [i, id] of [
		"Aquafin",
		"Folina",
		"Cristalume",
		"Violeta",
		"Aurora",
	].entries()) {
		const factor = [100,95,100,92,88][i];
		assert.equal(generationMs(id, id, 1), (600 - 60 * i) * factor);
		assert.equal(generationMs(id, id, 3), (420 - 42 * i) * factor);
	}
});

test("afinidades independentes da espécie, com herança, mutação e chance de não herdar", () => {
	const [a,b] = fresh("1", "A", () => 0).creatures;
	assert.deepEqual(a.affinities, ["madeira"]);
	assert.deepEqual(fresh("2", "B", n => n - 1).creatures[0].affinities, []);
	a.affinities = ["agua", "polen"];
	b.affinities = ["agua", "pedra"];
	const parents = [a,b];
	assert.deepEqual(drawAffinities("Lendária", n => n - 1, parents).affinities, []);
	assert.deepEqual(drawAffinities("Comum", () => 0, parents).affinities,
		["agua", "polen", "pedra", "madeira"]);
	for (const [i, rarity] of rules.eggRanks.entries()) {
		let inherited = 0;
		let mutated = 0;
		for (let ticket = 0; ticket < 100; ticket++) {
			const result = drawAffinities(rarity, n => ticket % n, [a]);
			if (result.affinities.includes("agua")) inherited++;
			if (result.affinityMutation) mutated++;
		}
		assert.equal(inherited, [20, 35, 50, 65, 80][i]);
		assert.equal(mutated, [5, 12, 25, 40, 60][i]);
	}
});
test("ovo mantém as afinidades privadas até eclodir e fusão usa os mesmos pais", () => {
	const p = newPlayer("1", "Ana");
	const [a,,b] = p.creatures;
	a.affinities = ["agua"];
	b.affinities = ["pedra"];
	p.eggs.push(egg(a, b, 0, 1, () => 0));
	assert.ok(!("affinities" in snapshotPlayer(p).eggs[0]));
	const saved = JSON.parse(JSON.stringify(p));
	saved.eggs[0].readyAt = 1;
	hatch(saved, 1);
	const child = saved.creatures.at(-1);
	assert.deepEqual(child.affinities, ["agua", "pedra", "madeira"]);
	assert.equal(child.origin.affinityMutation, "madeira");
	p.eggs = [];
	assert.ok(act(p, {type: "build", building: "laboratorio", x: 0, y: 0}).ok);
	assert.ok(act(p, {type: "fuse", consumeParents: true, first: a.id, second: b.id}, 1, () => 0).ok);
	assert.deepEqual(p.creatures.at(-1).affinities, child.affinities);
	assert.deepEqual(p.creatures.at(-1).ivs, a.ivs);
	assert.equal(p.creatures.at(-1).origin.affinityMutation, "madeira");
});
test("migração preserva afinidade antiga apenas quando o elemento corresponde a material", () => {
	const p = newPlayer("1","A");
	for (const c of p.creatures) delete c.affinities;
	assert.ok(restoreCreatures(p.creatures));
	assert.deepEqual(p.creatures.map(c => c.affinities), [[], [], ["agua"]]);
	p.creatures[2].affinities = [];
	assert.equal(restoreCreatures(p.creatures), false);
	assert.deepEqual(p.creatures[2].affinities, []);
});

test("fusão aplica 75% por afinidade e mantém o histórico das criaturas consumidas", () => {
	for (const ticket of [74, 75]) {
		const p = newPlayer("1", "Ana");
		const [a,b] = p.creatures;
		a.affinities = ["agua"];
		b.affinities = ["pedra"];
		a.level = 2;
		assert.ok(act(p, {type: "build", building: "laboratorio", x: 0, y: 0}).ok);
		assert.ok(act(p, {type: "fuse", consumeParents: true, first: a.id, second: b.id},
			1, n => n === 100 ? ticket : n - 1).ok);
		const child = p.creatures.at(-1);
		assert.deepEqual(child.affinities, ticket === 74 ? ["agua", "pedra"] : []);
		assert.equal(child.species, "Aureol");
		assert.equal(p.creatures.length, 2);
		const saved = JSON.parse(JSON.stringify(p));
		assert.ok(snapshotPlayer(saved).discoveries.includes("Lumifox"));
		assert.ok(act(saved, {type: "claim", goal: "evolution"}).ok);
	}
});

test("exclusão exige confirmação e só remove o ovo guardado da própria mochila", () => {
	const p = newPlayer("1", "Ana");
	const makeEgg = () => egg(p.creatures[0], p.creatures[2], 0, 1, () => 0);
	const stored = makeEgg(), listed = makeEgg(), incubating = makeEgg(), pending = makeEgg();
	p.eggs.push(stored, listed, incubating);
	p.nests.push({ ...nest, egg: pending, breeders: [], finishesAt: 60000 });
	assert.ok(exchangeEggs(p, undefined, { kind:"list", hours:24, egg:listed.id, price:2, fee:1 }, Date.now()));
	assert.ok(act(p, { type:"incubate", ...incubator, egg:incubating.id }, 1).ok);
	const before = structuredClone(p);
	const remove = { type:"deleteEgg", egg:stored.id, confirmed:true };
	const valid = (action) => accountRequest.safeParse({ v:1, type:"action", commandId:p.nextCommand, action }).success;
	assert.ok(valid(remove));
	for (const confirmed of [false, undefined]) {
		assert.ok(!valid({...remove, confirmed}));
		assert.ok(!act(p, {...remove, confirmed}).ok);
	}
	for (const other of [listed, incubating, pending, makeEgg()])
		assert.ok(!act(p, {...remove, egg:other.id}).ok);
	assert.deepEqual(p, before);
	assert.ok(act(p, remove).ok);
	assert.ok(!act(p, remove).ok);
	assert.deepEqual(p.eggs, before.eggs.slice(1));
	assert.deepEqual(p.nests,before.nests);
	assert.deepEqual(p.exchange,before.exchange);
	assert.deepEqual(p.resources,before.resources);
});
