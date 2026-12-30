import { individual, maxEnergy } from "../dist/server/src/creatures.js";
import { fighter } from "../dist/server/src/combat.js";
import { progressionView } from "../dist/server/src/progression.js";
import assert from "node:assert/strict";
import test from "node:test";
import { act, newPlayer, settle } from "../dist/server/src/game.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import { accountRequest } from "../dist/shared/src/protocol.js";

test("metas únicas, XP exato, avanço e desbloqueio", () => {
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
	for (const [x, building, goal] of [
		[0, "casa", "shelter"],
		[1, "laboratorio", "lab"],
	]) {
		assert.ok(act(p, { type: "build", x, y: 0, building }).ok);
		assert.ok(act(p, { type: "claim", goal }).ok);
		assert.equal(act(p, { type: "claim", goal }).ok, false);
	}
	assert.equal(p.level, 1);
	assert.equal(p.xp, 100);
	assert.ok(act(p, { type: "levelUp", target: 2 }).ok);
	assert.equal(p.level, 2);
	assert.equal(p.xp, 0);
	assert.equal(snapshotPlayer(p).progression.requiredXp, 200);
	assert.equal(snapshotPlayer(p).progression.unlocks[0].active, true);
	settle(p, 0, 120000);
	assert.ok(act(p, { type: "remove", x: 0, y: 0 }).ok);
	assert.ok(act(p, { type: "build", x: 0, y: 0, building: "casa" }).ok);
	assert.equal(act(p, claim).ok, false);
});
test("laboratório exige Logística para N2 e Engenharia para N3 antes de cobrar", () => {
	const p = newPlayer("1", "Ana");
	const site = { x: 1, y: 0 };
	const upgrade = { type: "upgrade", ...site };
	assert.ok(act(p, { type: "build", building: "laboratorio", ...site }).ok);
	const lab = () => snapshotPlayer(p).buildings.find((b) => b.type === "laboratorio");
	for (const [target, project, title] of [[2, "logistics", "Logística"], [3, "engineering", "Engenharia"]]) {
		p.level = target;
		for (const key in p.resources) p.resources[key] = 200;
		const before = structuredClone(p);
		assert.equal(lab().missingResearch, title);
		const denied = act(p, upgrade);
		assert.equal(denied.ok, false);
		assert.ok(denied.message.includes(title));
		assert.deepEqual(p, before);
		assert.ok(act(p, { type: "research", project }).ok);
		assert.equal(lab().missingResearch, undefined);
		assert.ok(act(p, upgrade).ok);
		assert.equal(lab().level, target);
	}
	p.progress.research = ["logistics"];
	assert.equal(lab().level, 3);
	assert.equal(lab().upgrade, null);
	assert.ok(act(p, { type: "research", project: "engineering" }).ok);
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
		{ ...evolve, creature: p.creatures[2].id, target: 3 },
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
test("avanço manual cobra os cinco recursos, conserva XP e rejeita repetição", () => {
	const p = newPlayer("1", "Ana");
	const action = { type: "levelUp", target: 2 };
	const valid = (action) => accountRequest.safeParse({ v: 1, type: "action", action, commandId: 1 }).success;
	assert.ok(valid(action));
	assert.ok(!valid({ ...action, cost: {} }));
	assert.ok(!act(p, action).ok);
	p.xp = 315;
	const offer = snapshotPlayer(p).progression.colonyUpgrade;
	assert.deepEqual(offer.cost, { madeira: 10, pedra: 10, agua: 5, polen: 5, cristal: 1 });
	for (const key of Object.keys(offer.cost)) {
		const short = structuredClone(p);
		short.resources[key] = offer.cost[key] - 1;
		const before = structuredClone(short);
		assert.ok(!act(short, action).ok);
		assert.deepEqual(short, before);
	}
	assert.ok(!act(p, { ...action, target: 3 }).ok);
	assert.ok(act(p, action).ok);
	assert.equal(p.xp, 215);
	assert.equal(p.level, 2);
	assert.ok(!act(p, action).ok);
	assert.ok(act(p, { ...action, target: 3 }).ok);
	assert.deepEqual(p.resources, { madeira: 90, pedra: 60, agua: 65, polen: 45, cristal: 5 });
	assert.equal(p.xp, 15);
});

test("evoluir a colônia libera a casa N2 e Logística", () => {
	const p = newPlayer("1", "Ana");
	settle(p, 0, 180000);
	const wood = p.resources.madeira;
	for (const a of [
		{ type: "build", building: "casa", x: 0, y: 0 },
		{ type: "build", building: "laboratorio", x: 1, y: 0 },
		{ type: "claim", goal: "lab" },
		{ type: "claim", goal: "shelter" },
		{ type: "levelUp", target: 2 },
		{ type: "upgrade", x: 0, y: 0 },
		{ type: "research", project: "logistics" },
	])
		assert.ok(act(p, a).ok);
	assert.equal(p.resources.madeira, wood - 140);
});
test("simulação da colônia inicial até engenharia sem injetar recursos", () => {
	const p = newPlayer("1", "Ana", (limit) => limit - 1);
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
	const work = () => {
		now = settle(p, now, now + 300000);
	};
	work();
	run({ type: "build", building: "casa", x: 0, y: 0 });
	claim("shelter");
	run({ type: "build", building: "laboratorio", x: 1, y: 0 });
	claim("lab");
	run({ type: "levelUp", target: 2 });
	assert.equal(p.level, 2);
	const [a, b, c] = p.creatures;
	run({ type: "research", project: "logistics" });
	work();
	for (const worker of [a, b]) run({ type: "assign", creature: worker.id, task: null });
	now = settle(p, now, now + 60000);
	run({ type: "build", building: "ninho", x: 2, y: 0 });
	run({ type: "build", building: "incubadora", x: 3, y: 0 });
	run({ type: "breed", x: 2, y: 0, first: a.id, second: c.id });
	run({ type: "fuse", consumeParents: true, first: a.id, second: b.id });
	claim("fusion");
	run({ type: "evolve", creature: p.creatures.at(-1).id, target: 2 });
	claim("evolution");
	assert.ok(!act(p, { type: "claim", goal: "birth" }, now).ok);
	const start = settle(p, now, p.nests[0].finishesAt);
	now = start;
	run({ type: "incubate", x: 3, y: 0, egg: p.eggs[0].id });
	now = p.eggs[0].readyAt;
	settle(p, start, now);
	claim("birth");
	assert.equal(p.creatures.length, 3);
	const worker = p.creatures.find((c) => c.role === "trabalhador");
	run({ type: "assign", creature: worker.id, task: "agua" });
	settle(p, now, now + 180000);
	now += 180000;
	run({ type: "assign", creature: worker.id, task: "polen" });
	work();
	run({ type: "refine" });
	run({ type: "levelUp", target: 3 });
	assert.equal(p.level, 3);
	run({ type: "refine" });
	run({ type: "refine" });
	run({ type: "upgrade", x: 1, y: 0 });
	run({ type: "research", project: "engineering" });
	assert.equal(p.resources.cristal, 1);
	assert.equal(p.level, 3);
});

test("guerreiros evoluem até N3 com Logística e laboratório, sem liberar coleta", () => {
	for (const species of ["bronzim", "embercub", "zafiro", "folhacero", "noctis", "starwhisp"]) {
		const p = newPlayer("1", "Ana");
		const c = individual(species, 3);
		p.creatures.push(c);
		const before = fighter(c);
		const energy = maxEnergy(c);
		const evolve = (target) => act(p, { type: "evolve", creature: c.id, target }).ok;
		assert.equal(c.role, "guerreiro");
		assert.ok(snapshotPlayer(p).progression.evolutionRoles.includes(c.role));
		assert.ok(act(p, { type: "build", building: "laboratorio", x: 1, y: 0 }).ok);
		p.level = 2;
		assert.ok(!evolve(2));
		assert.ok(act(p, { type: "research", project: "logistics" }).ok);
		assert.ok(evolve(2));
		assert.ok(!evolve(3));
		p.level = 3;
		assert.ok(!evolve(3));
		assert.ok(act(p, { type: "upgrade", x: 1, y: 0 }).ok);
		assert.ok(act(p, { type: "refine" }).ok);
		assert.ok(evolve(3));
		assert.equal(c.level, 3);
		assert.equal(fighter(c).hp, before.hp + 12);
		assert.equal(fighter(c).attack, before.attack + 4);
		assert.equal(maxEnergy(c), energy + 4);
		assert.equal(c.role, "guerreiro");
		assert.ok(!evolve(4));
		assert.ok(!act(p, { type: "assign", creature: c.id, task: "agua" }).ok);
	}
});

test("reprodutor evolui até N3 sem receber tarefas nem mudar de profissão", () => {
	const p = newPlayer("1", "Ana");
	const c = p.creatures[2];
	const evolve = { type: "evolve", creature: c.id, target: 2 };
	const assign = { type: "assign", creature: c.id, task: "agua" };
	assert.ok(snapshotPlayer(p).progression.evolutionRoles.includes(c.role));
	assert.ok(!act(p, assign).ok);
	assert.ok(act(p, { type: "build", building: "laboratorio", x: 1, y: 0 }).ok);
	p.level = 2;
	assert.ok(!act(p, evolve).ok);
	assert.ok(act(p, { type: "research", project: "logistics" }).ok);
	const before = structuredClone(p.resources);
	assert.ok(act(p, evolve).ok);
	assert.deepEqual(p.resources, {
		...before,
		agua: before.agua - 15,
		polen: before.polen - 12,
		cristal: before.cristal - 1,
	});
	assert.equal(c.level, 2);
	assert.equal(p.creatures[0].level, 1);
	assert.ok(!act(p, evolve).ok);
	assert.ok(!act(p, { ...evolve, target: 3 }).ok);
	p.level = 3;
	assert.ok(!act(p, { ...evolve, target: 3 }).ok);
	assert.ok(act(p, { type: "upgrade", x: 1, y: 0 }).ok);
	assert.ok(act(p, { type: "refine" }).ok);
	assert.ok(act(p, { ...evolve, target: 3 }).ok);
	assert.equal(c.level, 3);
	assert.equal(c.role, "reprodutor");
	assert.ok(!act(p, assign).ok);
	assert.equal(c.task, null);
	assert.ok(!act(p, { ...evolve, target: 4 }).ok);
	settle(p, 0, 120000);
	assert.ok(act(p, { type: "assign", creature: p.creatures[1].id, task: "polen" }).ok);
	settle(p, 120000, 300000);
	assert.ok(
		act(p, { type: "build", building: "ninho", x: 0, y: 0 }).ok &&
			act(p, {
				type: "breed",
				x: 0,
				y: 0,
				first: c.id,
				second: p.creatures[0].id,
			}).ok,
	);
});

test("Patrulha exige encontros distintos em três dias e paga uma vez por semana", () => {
	let p = newPlayer("1", "Ana");
	const team = p.creatures.map((c) => c.id);
	for (const c of p.creatures.slice(0, 2)) c.level = 2;
	const monday = Date.parse("2026-12-28T03:00:00Z");
	const day = 86400000;
	const weekly = (at) => progressionView(p, at).weekly;
	const fight = (encounter, at, ids = team) => {
		assert.ok(act(p, { type: "battle", encounter, team: ids }, at).ok);
	};
	const claim = { type: "claim", goal: weekly(monday).id };
	assert.ok(accountRequest.safeParse({ v: 1, type: "action", action: claim, commandId: 1 }).success);
	fight("grove", monday, [team[0]]);
	assert.deepEqual(weekly(monday).today, []);
	fight("grove", monday);
	fight("grove", monday);
	assert.deepEqual(weekly(monday).today, ["grove"]);
	fight("marsh", monday);
	fight("ridge", monday);
	assert.equal(weekly(monday).daysDone, 1);
	assert.deepEqual(weekly(monday + day).today, []);
	assert.equal(act(p, claim, monday + day).ok, false);
	for (const offset of [2, 6]) {
		const now = monday + offset * day;
		fight("marsh", now);
		fight("grove", now);
	}
	const reset = monday + 7 * day;
	const last = reset - 1;
	assert.equal(weekly(last).daysDone, 3);
	assert.equal(weekly(last).completed, true);
	const before = p.exchange.seals;
	const xp = p.xp;
	assert.ok(act(p, claim, last).ok);
	assert.equal(p.exchange.seals, before + 1);
	assert.equal(p.level, 1);
	assert.equal(p.xp, xp + 75);
	p = JSON.parse(JSON.stringify(p));
	assert.equal(act(p, claim, last).ok, false);
	assert.equal(weekly(reset).claimed, false);
	assert.equal(weekly(reset).daysDone, 0);
	assert.notEqual(weekly(reset).id, claim.goal);
	for (let i = 0; i < 3; i++) {
		fight("grove", reset + i * day);
		fight("marsh", reset + i * day);
	}
	const now = reset + 2 * day;
	assert.equal(act(p, claim, now).ok, false);
	assert.ok(act(p, { type: "claim", goal: weekly(now).id }, now).ok);
	assert.equal(p.exchange.seals, before + 2);
});
