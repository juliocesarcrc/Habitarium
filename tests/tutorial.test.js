import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { act, newPlayer } from "../dist/server/src/game.js";
import { costs } from "../dist/server/src/economy.js";
import { snapshotPlayer } from "../dist/server/src/world.js";
import { lessons, lessonStatus } from "../dist/client/src/tutorial.js";
import { request } from "../dist/shared/src/protocol.js";
import { version } from "../dist/shared/src/version.js";

const html = readFileSync("client/index.html", "utf8");
test("guia cobre todas as estruturas, os atalhos e os requisitos de uma nova colônia", () => {
	const p = snapshotPlayer(newPlayer("tutorial", "Ana"));
	const ids = lessons.map((l) => l.id);
	assert.equal(new Set(ids).size, ids.length);
	for (const k of ["centro", ...Object.keys(costs)]) assert(ids.includes(k), k);
	for (const [, id] of html.matchAll(/id="(open-[a-z-]+)"/g))
		if (id !== "open-guide")
			assert(
				lessons.some((l) => l.button === id),
				id,
			);
	for (const page of lessons) {
		if (page.button) assert(html.includes(`id="${page.button}"`), page.button);
		assert.doesNotMatch(lessonStatus(page, p, JSON.stringify), /undefined|NaN/);
		if (page.quiz) assert([0, 1].includes(page.quiz[2]));
	}
});
test("a tarefa de coletar água só é marcada após a atribuição", () => {
	const p = newPlayer("tutorial", "Ana");
	const worker = p.creatures.find((c) => c.role === "trabalhador");
	const lesson = lessons.find((l) => l.id === "workers");
	assert(!lesson.check(snapshotPlayer(p)));
	assert(act(p, { type: "assign", task: "agua", creature: worker.id }).ok);
	assert(lesson.check(snapshotPlayer(p)));
});
test("pausa, retomada e conclusão não alteram XP, missões, materiais ou relógio da colônia", () => {
	const p = newPlayer("tour", "Ana");
	assert.equal(p.tutorial.page, "");
	const baseline = structuredClone(p);
	for (const page of ["ninho", "welcome"]) {
		const action = { type: "tutorial", page, finished: page === "welcome" };
		const valid = (a) =>
			request.safeParse({
				type: "action",
				v: version,
				commandId: p.nextCommand,
				action: a,
			}).success;
		assert(valid(action));
		assert(!valid({ ...action, xp: 999 }));
		assert(!valid({ ...action, page: "<script>" }));
		assert(act(p, action).ok);
		const saved = JSON.parse(JSON.stringify(p));
		assert.deepEqual(snapshotPlayer(saved).tutorial, {
			page,
			finished: action.finished,
		});
		assert.deepEqual(p, {
			...baseline,
			nextCommand: p.nextCommand,
			tutorial: p.tutorial,
		});
	}
	assert.equal(p.nextCommand, 3);
});
