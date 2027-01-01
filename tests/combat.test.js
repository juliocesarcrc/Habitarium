import { accountRequest } from "../dist/shared/src/protocol.js";
import test from "node:test";
import assert from "node:assert/strict";
import { act, newPlayer, settle } from "../dist/server/src/game.js";
import { battle, expedition, team } from "../dist/server/src/combat.js";
import { individualBonuses } from "../dist/server/src/config/individual.config.js";

test("progressão de dificuldade ponderada pelos bônus dos três fundadores N1", (t) => {
	const p = newPlayer("1", "Ana");
	p.buildings.push({ type: "torre", level: 1, x: 0, y: 0 });
	const ids = p.creatures.map((c) => c.id);
	const paths = ["grove", "marsh", "ridge", "siege"];
	// Isolate combat from route unlocks and first-win rewards.
	p.combat.cleared = [...paths];
	const wins = Object.fromEntries(paths.map((id) => [id, 0]));
	const rolls = p.creatures.flatMap((c) =>
		["hp", "attack", "armor"].map((stat) => ({ c, stat })));
	let total = 0;
	function visit(i, probability) {
		if (i === rolls.length) {
			total += probability;
			for (const id of paths)
				if (battle(p, id, ids).won) wins[id] += probability;
			return;
		}
		const { c, stat } = rolls[i];
		const { chance, max } = individualBonuses[stat];
		for (let value = 0; value <= max; value++) {
			c.ivs[stat] = value;
			visit(i + 1, probability * (value ? chance / max : 100 - chance) / 100);
		}
	}
	visit(0, 1);
	t.diagnostic(paths.map((id) => `${id} ${(wins[id] * 100).toFixed(2)}%`).join(", "));
	assert.ok(Math.abs(total - 1) < 1e-9);
	assert.equal(wins.grove, total);
	assert.ok(wins.marsh >= 0.6 && wins.marsh <= 0.8);
	assert.ok(wins.siege >= 0.4 && wins.siege <= 0.6);
	assert.ok(wins.ridge > 0 && wins.ridge < 0.25);
});

test("equipe própria de até três indivíduos, em ordem da colônia", () => {
	const p = newPlayer("1", "Ana"),
		ids = p.creatures.map((c) => c.id);
	for (const bad of [[], [ids[0], ids[0]], ["outro"], [...ids, "quarto"]])
		assert.equal(team(p, bad), null);
	const before = team(p, ids.toReversed());
	assert.deepEqual(
		before.map((c) => c.id),
		ids,
	);
	assert.equal(new Set(before.map((c) => c.skill)).size, 3);
	p.creatures[0].level++;
	assert.equal(team(p, ids)[0].attack, before[0].attack + 2);
});

test("derrota, vitória e repetição sem alterar trabalhadores ou duplicar prêmio", () => {
	const p = newPlayer("1", "Ana");
	const original = structuredClone(p.creatures);
	const a = {
		type: "battle",
		encounter: "grove",
		team: p.creatures.map((c) => c.id),
	};
	assert.ok(act(p, { ...a, team: a.team.slice(0, 1) }).ok);
	assert.equal(p.combat.last.won, false);
	assert.equal(p.xp, 0);
	assert.ok(act(p, a).ok);
	assert.equal(p.combat.last.won, true);
	assert.equal(p.xp, 15);
	assert.ok(act(p, a).ok);
	assert.equal(p.combat.last.reward, 0);
	assert.equal(p.xp, 15);
	assert.deepEqual(p.combat.cleared, ["grove"]);
	assert.deepEqual(p.creatures, original);
});

test("chaves dos biomas e torre controlam rotas e defesa", () => {
	const p = newPlayer("1", "Ana");
	const fight = (encounter) =>
		act(p, { type: "battle", encounter, team: p.creatures.map((c) => c.id) });
	const before = structuredClone(p);
	for (const id of ["siege", "ridge", "marsh", "unknown"])
		assert.ok(!fight(id).ok);
	assert.deepEqual(p, before);
	assert.ok(fight("grove").ok);
	assert.deepEqual(expedition(p).treasures, ["Resina lunar"]);
	assert.ok(fight("marsh").ok);
	assert.ok(act(p, { type: "build", building: "torre", x: 0, y: 0 }).ok);
	assert.ok(fight("siege").ok);
	const damage = p.combat.last.rounds[0].received;
	p.level = 2;
	assert.ok(act(p, { type: "upgrade", x: 0, y: 0 }, 0).ok);
	settle(p, 120000, 120000);
	assert.ok(fight("siege").ok);
	assert.equal(p.combat.last.rounds[0].received, damage - 2);
	assert.ok(act(p, { type: "remove", x: 0, y: 0 }).ok);
	assert.ok(!fight("siege").ok);
});

test("contrato recusa PvP, alvo, resultado, dano ou recompensa no pedido", () => {
	const p = newPlayer("1", "Ana");
	const a = { type: "battle", encounter: "grove", team: [p.creatures[0].id] };
	const valid = (action) =>
		accountRequest.safeParse({ v: 1, type: "action", commandId: 1, action })
			.success;
	assert.ok(valid(a));
	for (const forged of [
		{ type: "pvp" },
		{ target: p.id },
		{ won: true },
		{ damage: 99 },
		{ xp: 99 },
		{ team: [] },
		{ team: Array(4).fill(a.team[0]) },
	])
		assert.ok(!valid({ ...a, ...forged }));
});

test("evoluir os dois trabalhadores permite vencer todos os encontros sem espécies raras", () => {
	for (const level of [1, 2, 3]) {
		// Isola a evolução usando uma equipe sem bônus individuais.
		const p = newPlayer("1", "Ana", (n) => n - 1);
		const ids = p.creatures.map((c) => c.id);
		for (const c of p.creatures.slice(0, 2)) c.level = level;
		p.buildings.push({ type: "torre", level, x: 0, y: 0 });
		const before = structuredClone(p);
		for (const team of [
			[ids[0], ids[0]],
			[newPlayer("2", "Bob").creatures[0].id],
		]) {
			assert.ok(!act(p, { type: "battle", encounter: "grove", team }).ok);
			assert.deepEqual(p, before);
		}
		for (const encounter of ["grove", "marsh", "ridge", "siege"]) {
			const result = act(p, { type: "battle", encounter, team: ids });
			if (level === 1 && encounter === "ridge") {
				assert.ok(!result.ok);
				continue;
			}
			assert.ok(result.ok);
			const { won, rounds } = p.combat.last;
			assert.equal(won, level > 1 || encounter === "grove");
			assert.ok(rounds.length > 0 && rounds.length <= 10);
			assert.ok(
				rounds.every(
					(r) => r.received >= 0 && r.remaining >= 0 && r.damage > 0,
				),
			);
		}
		assert.equal(expedition(p).treasures.length, level === 1 ? 1 : 4);
		assert.deepEqual(p.creatures, before.creatures);
		assert.deepEqual(p.resources, before.resources);
	}
});
