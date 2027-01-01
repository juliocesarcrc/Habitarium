import test from "node:test";
import assert from "node:assert/strict";
import { SPECIES, rules } from "../dist/server/src/catalog.js";
import { individual, traits } from "../dist/server/src/creatures.js";
import { battle, fighter } from "../dist/server/src/combat.js";
import { egg, eggPrice, generationMs } from "../dist/server/src/breeding.js";
import { act, newPlayer, settle } from "../dist/server/src/game.js";
import { pairBonus, pairWeights } from "../dist/shared/src/pair.js";

test("identificadores seguem a grafia exibida sem acentos", () => {
	for (const [id, entry] of Object.entries(SPECIES)) {
		assert.equal(id, entry.name.normalize("NFD").replace(/\p{M}/gu, ""));
	}
	assert.equal(SPECIES.Estelisco.name, "Estelisco");
	assert.equal(SPECIES.Folhacero.name, "Folhácero");
});

test("todas as espécies têm vida, inclusive carregadores e reprodutores", () => {
	for (const id of Object.keys(SPECIES)) {
		const c = individual(id, 0);
		const stats = fighter(c);
		assert.ok(stats.hp > 0);
		assert.equal(stats.maxHp, traits[id].hp);
		c.level++;
		assert.equal(fighter(c).hp, stats.hp + 6);
	}
});

test("Folhacero dobra o dano após defesa e pode esquivar sem perder vida permanente", () => {
	const p = newPlayer("1", "Ana");
	const warrior = individual("Folhacero", 0);
	p.creatures = [warrior];
	const rounds = (roll) =>
		battle(p, "grove", [warrior.id], () => roll).rounds[0];
	const normal = rounds(99);
	const lucky = rounds(0);
	assert.equal(lucky.damage, 2 * normal.damage);
	assert.ok(normal.received > 0);
	assert.equal(lucky.received, 0);
	assert.equal(fighter(warrior).hp, traits.Folhacero.hp);
});

test("Solario poupa o quarto gasto e recebe o bônus de mineração", () => {
	const p = newPlayer("1", "Ana");
	const c = individual("Solario", 0);
	p.creatures = [c];
	c.position = { x: p.mine.x, y: p.mine.y };
	c.energySpent = 3;
	const before = c.energy;
	assert.ok(act(p, { type: "assign", creature: c.id, task: "cristal" }).ok);
	settle(p, 0, 15300);
	assert.equal(c.cargo.amount, 2);
	assert.equal(c.energy, before);
	assert.equal(c.energySpent, 0);
});

test("melhor bônus por atributo, custo real, mutação e herança no ovo", () => {
	const a = individual("Aurora", 0),
		b = individual("Violeta", 1);
	a.ivs = b.ivs = { hp: 3, armor: 1, speed: 1, attack: 1, energy: 1 };
	const best = pairBonus(traits.Aurora.breeder, traits.Violeta.breeder);
	assert.deepEqual(
		best,
		pairBonus(traits.Violeta.breeder, traits.Aurora.breeder),
	);
	const base = rules.eggWeights[7];
	const weights = pairWeights(base, best);
	assert.equal(
		Object.values(weights).reduce((n, x) => n + x),
		rules.eggScale,
	);
	assert.equal(weights.Rara, (base.Rara * 11) / 10);
	assert.equal(generationMs(a.species, b.species, 1), 34320);
	const result = egg(a, b, 0, 1, (n) =>
		n === 100 ? 80 : n === rules.scale ? 250 : 0,
	);
	assert.deepEqual(result.cost, eggPrice(b.species, a.species));
	assert.equal(result.cost.polen, 7);
	assert.deepEqual(result.mutations, [0, 1]);
	assert.deepEqual(result.ivs, a.ivs);
});
