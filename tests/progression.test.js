import assert from "node:assert/strict";
import test from "node:test";
import { act, newPlayer, settle } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import { accountRequest } from "../dist/shared/src/protocol.js";

test("metas únicas, XP excedente, avanço e desbloqueio", () => {
	const p = newPlayer("1", "Ana");
	const claim = { type: "claim", goal: "shelter" };
	assert.equal(act(p, claim).ok, false);
	assert.equal(
		accountRequest.safeParse({
			type: "action",
			commandId: 1,
			v: 1,
			action: { ...claim, xp: 999 },
		}).success,
		false,
	);
	assert.ok(act(p, { type: "collect" }).ok);
	for (const [x, building, goal] of [
		[0, "casa", "shelter"],
		[1, "laboratorio", "lab"],
	]) {
		assert.ok(act(p, { type: "build", x, y: 0, building }).ok);
		assert.ok(act(p, { type: "claim", goal }).ok);
		assert.equal(act(p, { type: "claim", goal }).ok, false);
	}
	assert.equal(p.level, 2);
	assert.equal(p.xp, 2);
	assert.equal(snapshotPlayer(p).progression.requiredXp, 200);
	assert.equal(snapshotPlayer(p).progression.unlocks[0].active, true);
	assert.ok(act(p, { type: "remove", x: 0, y: 0 }).ok);
	assert.ok(act(p, { type: "build", x: 0, y: 0, building: "casa" }).ok);
	assert.equal(act(p, claim).ok, false);
});
test("pesquisa, evolução e capacidade com engenharia", () => {
	const p = newPlayer("1", "Ana");
	const project = { type: "research", project: "logistics" };
	const evolve = { type: "evolve", creature: p.creatures[0].id, target: 2 };
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 1, y: 0 }).ok);
	assert.ok(!act(p, project).ok);
	p.level = 2;
	assert.ok(!act(p, evolve).ok);
	assert.ok(act(p, project).ok);
	const before = structuredClone(p);
	for (const a of [
		project,
		{ ...evolve, creature: p.creatures[2].id },
		{ ...evolve, creature: "foreign" },
		{ ...evolve, target: 3 },
	])
		assert.ok(!act(p, a).ok);
	assert.deepEqual(p, before);
	assert.ok(act(p, evolve).ok);
	assert.ok(!act(p, evolve).ok);
	assert.equal(p.creatures[0].level, 2);
	p.level = 3;
	const engineering = { ...project, project: "engineering" };
	assert.ok(!act(p, engineering).ok);
	for (const k in p.resources) p.resources[k] = 200;
	assert.ok(act(p, { type: "upgrade", x: 1, y: 0 }).ok);
	assert.ok(act(p, engineering).ok);
	assert.ok(act(p, { type: "build", building: "deposito", x: 2, y: 0 }).ok);
	assert.equal(snapshotPlayer(p).capacity, 350);
	p.resources.agua = 220;
	assert.ok(!act(p, { type: "remove", x: 2, y: 0 }).ok);
});
test("refino sem laboratório, lote inteiro e sem XP grátis", () => {
	const p = newPlayer("1", "Ana");
	const a = { type: "refine" };
	p.resources.cristal = 0;
	assert.ok(act(p, a).ok);
	assert.equal(p.resources.cristal, 1);
	assert.equal(p.resources.agua, 70);
	p.level = 3;
	p.resources.cristal = 199;
	const before = structuredClone(p);
	assert.ok(!act(p, a).ok);
	assert.deepEqual(p, before);
	p.resources.cristal = 198;
	assert.ok(act(p, a).ok);
	assert.equal(p.resources.cristal, 200);
	assert.equal(p.xp, 0);
	p.resources.cristal = 0;
	p.resources.polen = 0;
	const empty = structuredClone(p);
	assert.ok(!act(p, a).ok);
	assert.deepEqual(p, empty);
});
test("feira usa o dia UTC do servidor, não repete nem cobra oferta expirada", () => {
	const p = newPlayer("1", "Ana");
	const a = { type: "trade", day: 0 };
	assert.ok(act(p, a, 86399999).ok);
	const before = structuredClone(p);
	assert.ok(!act(p, a, 86399999).ok);
	assert.ok(!act(p, a, 86400000).ok);
	assert.deepEqual(p, before);
	assert.ok(act(p, { ...a, day: 1 }, 86400000).ok);
	assert.ok(!act(p, a, 0).ok);
	assert.equal(p.resources.cristal, 10);
	assert.equal(p.resources.pedra, 75);
	assert.equal(p.resources.madeira, 100);
	assert.equal(p.xp, 20);
});
test("melhorar a casa cedo ainda deixa madeira para Logística", () => {
	const p = newPlayer("1", "Ana");
	for (const a of [
		{ type: "collect" },
		{ type: "build", building: "casa", x: 0, y: 0 },
		{ type: "upgrade", x: 0, y: 0 },
		{ type: "build", building: "laboratorio", x: 1, y: 0 },
		{ type: "claim", goal: "lab" },
		{ type: "claim", goal: "shelter" },
		{ type: "research", project: "logistics" },
	])
		assert.ok(act(p, a).ok);
	assert.equal(p.resources.madeira, 2);
});
test("simulação da colônia inicial até engenharia sem injetar recursos", () => {
	const p = newPlayer("1", "Ana");
	let now = p.lastAction;
	const run = (action) => {
		const result = act(p, action, now, () => 0);
		assert.ok(
			result.ok,
			JSON.stringify({ action, result, balance: p.resources }),
		);
		assert.ok(
			Object.values(p.resources).every(
				(n) => n >= 0 && n <= snapshotPlayer(p).capacity,
			),
		);
	};
	const claim = (goal) => run({ type: "claim", goal });
	run({ type: "collect" });
	run({ type: "build", building: "casa", x: 0, y: 0 });
	claim("shelter");
	run({ type: "build", building: "laboratorio", x: 1, y: 0 });
	claim("lab");
	assert.equal(p.level, 2);
	const [a, b, c] = p.creatures;
	run({ type: "research", project: "logistics" });
	run({ type: "breed", first: a.id, second: c.id });
	run({ type: "fuse", first: a.id, second: b.id });
	claim("fusion");
	run({ type: "evolve", creature: a.id, target: 2 });
	claim("evolution");
	assert.ok(!act(p, { type: "claim", goal: "birth" }, now).ok);
	const start = now;
	now = p.eggs[0].readyAt;
	settle(p, start, now);
	claim("birth");
	assert.equal(p.creatures.length, 5);
	for (let i = 0; i < 6; i++) {
		now += 2000;
		run({ type: "collect" });
	}
	assert.equal(p.level, 3);
	run({ type: "refine" });
	run({ type: "upgrade", x: 1, y: 0 });
	run({ type: "research", project: "engineering" });
	assert.equal(p.resources.cristal, 1);
	assert.equal(p.level, 3);
});
