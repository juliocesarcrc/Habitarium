import { test } from "node:test";
import assert from "node:assert/strict";
import { act, newPlayer, settle } from "../dist/server/src/game.js";
import { individual } from "../dist/server/src/creatures.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import { advanceAdventure } from "../dist/server/src/exploration.js";
import { fieldPose } from "../dist/client/src/fieldMotion.js";
import {
	rewards,
	eggWeights,
	chestWeights,
} from "../dist/server/src/config/exploration-rewards.config.js";
const now = 1700000000000;
test("caminhada de duas casas preserva a curva e a câmera acompanha cada trecho", () => {
	const p = setup();
	assert(start(p));
	const r = p.adventure.run;
	const u = r.party[0];
	r.foes = [];
	r.finds = {};
	r.hazards = {};
	const corner = r.camp + 1,
		end = corner + r.size;
	r.tiles = Array.from(r.tiles, (_, n) =>
		[r.camp, corner, end].includes(n) ? "." : "#",
	).join("");
	assert(order(p, "move", { at: end }));
	advanceAdventure(p, now + 1000);
	assert.deepEqual(u.trail, [r.camp, corner, end]);
	const pose = fieldPose(u, r.camp, r.size, 0.5);
	assert.equal(pose.x, 2);
	assert.equal(pose.y, 1);
	assert.equal(fieldPose(u, r.camp, r.size, 0.25).right, true);
	assert.equal(fieldPose(u, r.camp, r.size, 0.75).right, false);
	assert.equal(fieldPose(u, r.camp, r.size, 1).walking, false);
	assert.equal(fieldPose(u, 0, r.size, 0.25).walking, false);
});
test("a primeira casa pode interromper o deslocamento, inclusive sob chuva", () => {
	for (const condition of ["trap", "event", "rain", "enemy"]) {
		const p = setup();
		assert(start(p));
		const r = p.adventure.run,
			u = r.party[0],
			first = r.camp + 1,
			end = first + 1;
		r.tiles = ".".repeat(r.size * r.size);
		r.hazards = condition === "trap" ? { [first]: 1 } : {};
		r.finds = condition === "event" ? { [first]: 0 } : {};
		r.rain = condition === "rain" ? 3 : 0;
		if (condition === "enemy") {
			r.foes = [{ ...r.foes[0], pos: first, kind: 2, hp: 60 }];
			assert(order(p, "target", { at: first }));
		} else {
			r.foes = [];
			assert(order(p, "move", { at: end }));
		}
		advanceAdventure(p, now + 1000);
		assert.equal(u.pos, condition === "enemy" ? r.camp : first);
		if (condition === "enemy") assert(r.foes[0].hp < 60);
		if (condition === "trap") assert(u.stuck > 0);
		if (condition === "event") assert.equal(r.finds[first], undefined);
	}
});
function setup(level = 1) {
	const p = newPlayer("forest", "Ana");
	p.level = level;
	p.buildings.push(
		{ type: "posto", level: 1, x: 0, y: 0 },
		{ type: "casa", level: 2, x: 0, y: 1 },
	);
	p.creatures.push(individual("Bronzim", 3), individual("Zafiro", 4));
	return p;
}
function start(p, team = [p.creatures[3].id]) {
	return act(p, { type: "explore", team }, now).ok;
}
function order(p, order, extra = {}, roll = () => 0) {
	return act(
		p,
		{ type: "field", order, run: p.adventure.run?.id, ...extra },
		now + 2000,
		roll,
	).ok;
}
test("tabelas e mapas conectados em todos os níveis, sem vazamento do mapa ou mímico", () => {
	for (const weights of [chestWeights, ...eggWeights, ...rewards]) {
		assert.equal(
			weights.reduce((n, x) => n + Math.round(x * 100), 0),
			10000,
		);
		assert(weights.every((x) => x > 0));
	}
	for (let i = 1; i <= 10; i++) {
		const p = setup(i);
		assert(start(p));
		const r = p.adventure.run,
			v = snapshotPlayer(p).adventure.run;
		assert.equal(v.chest, null);
		assert.equal(v.tiles[r.chest], "?");
		assert(!("mimic" in v || "hazards" in v));
		assert(!order(p, "move", { at: r.chest }));
		const reached = new Set([r.camp]);
		for (const pos of reached)
			for (const n of [pos - 1, pos + 1, pos - r.size, pos + r.size]) {
				if (r.tiles[n] === "." && Math.abs((n % r.size) - (pos % r.size)) <= 1)
					reached.add(n);
			}
		assert(reached.has(r.chest));
		assert.equal(r.size, 16 + 4 * i);
	}
});
test("posto, exclusividade, limite diário, bloqueio de uso simultâneo e abandono", () => {
	const p = setup(),
		id = p.creatures[3].id;
	assert(!start(p, [p.creatures[0].id]));
	assert(!start(p, [id, id]));
	const post = p.buildings.splice(1, 1)[0];
	assert(!start(p));
	p.buildings.push(post);
	assert(start(p));
	assert(!start(p));
	assert(!act(p, { type: "battle", encounter: "grove", team: [id] }, now).ok);
	assert(!act(p, { type: "walk", creature: id, x: 2, y: 2 }, now).ok);
	assert(!act(p, { type: "evolve", creature: id, target: 2 }, now).ok);
	p.adventure.run.bag = { materials: { agua: 11 }, seals: 2, eggs: ["Rara"] };
	assert(order(p, "abandon"));
	assert.equal(p.adventure.pending.materials.agua, 5);
	assert.equal(p.exchange.seals, 0);
	assert.equal(p.adventure.pending.eggs.length, 0);
	for (let i = 0; i < 2; i++) {
		assert(start(p));
		assert(order(p, "exit"));
	}
	assert(!start(p));
	assert(act(p, { type: "explore", team: [id] }, now + 86400000).ok);
});
test("movimento individual, armadilha, retorno em grupo, retomada sem simular horas", () => {
	let p = setup();
	assert(
		start(
			p,
			p.creatures.slice(3).map((c) => c.id),
		),
	);
	let r = p.adventure.run;
	const at = r.camp + 1;
	r.hazards[at] = 0;
	r.foes = [];
	assert(order(p, "move", { unit: r.party[0].id, at }));
	p = JSON.parse(JSON.stringify(p));
	r = p.adventure.run;
	settle(p, now, now + 3600000);
	assert.equal(r.tick, 1);
	assert.equal(r.party[0].pos, at);
	assert.equal(r.party[1].pos, r.camp);
	assert(r.party[0].hp < r.party[0].maxHp);
	assert(!order(p, "exit"));
	assert(order(p, "camp"));
	advanceAdventure(p, now + 3601000);
	assert(order(p, "exit"));
});
test("mímico exige vitória e selos só entram uma vez no acampamento", () => {
	const p = setup();
	assert(start(p));
	const r = p.adventure.run;
	assert(!order(p, "loot"));
	r.foes = [];
	r.chest = r.camp + 1;
	r.mimic = true;
	assert(order(p, "loot"));
	assert(!order(p, "loot"));
	assert.equal(r.bag.seals, 0);
	assert(order(p, "skill"));
	assert(!order(p, "skill"));
	for (let i = 1; i <= 4; i++)
		advanceAdventure(p, now + 1000 * i, (n) => n - 1);
	assert(r.opened);
	assert.equal(r.foes.length, 0);
	assert(r.bag.seals > 0);
	assert.equal(p.exchange.seals, 0);
	const run = r.id;
	assert(order(p, "exit"));
	assert.equal(p.exchange.seals, r.bag.seals);
	assert(!order(p, "exit", { run }));
	assert.equal(p.exchange.seals, r.bag.seals);
});
test("ovo lendário no N1, estoque cheio e resgate sem duplicação", () => {
	const p = setup();
	assert(start(p));
	const r = p.adventure.run;
	r.chest = r.camp + 1;
	r.mimic = false;
	r.tier = 0;
	r.biome = 0;
	const rolls = [9000, 9999];
	assert(order(p, "loot", {}, () => rolls.shift()));
	assert.deepEqual(r.bag.eggs, ["Lendária"]);
	assert(!order(p, "loot"));
	p.resources.agua = 200;
	r.bag.materials.agua = 20;
	assert(order(p, "exit"));
	assert.equal(p.adventure.pending.materials.agua, 20);
	assert.equal(p.eggs.length, 1);
	assert.equal(p.eggs[0].readyAt, null);
	assert.equal(p.eggs[0].rarity, "Lendária");
	p.resources.agua = 150;
	assert(act(p, { type: "unpack" }, now).ok);
	assert.equal(p.resources.agua, 170);
	assert(!act(p, { type: "unpack" }, now).ok);
});
test("derrota guarda um quarto dos materiais e aplica recuperação", () => {
	const p = setup();
	assert(start(p));
	const r = p.adventure.run;
	r.bag = { materials: { pedra: 12 }, eggs: ["Rara"], seals: 3 };
	r.party[0].hp = 1;
	r.party[0].poison = 1;
	advanceAdventure(p, now + 1000);
	assert.equal(p.adventure.run, null);
	assert.equal(p.adventure.pending.materials.pedra, 3);
	assert(!start(p));
	assert.equal(p.exchange.seals, 0);
	assert(!p.adventure.pending.eggs.length);
});
