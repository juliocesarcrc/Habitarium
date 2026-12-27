import { rateWindow } from "../dist/server/src/transport.js";
import test from "node:test";
import assert from "node:assert/strict";
import { difference, merge } from "../dist/shared/src/sync.js";
test("atualização incremental preserva campos e rejeita lacunas e outra colônia", () => {
	const first = {
		revision: "9007199254740992",
		player: {
			id: "a",
			nextCommand: 1,
			resources: { madeira: 90 },
			buildings: [{ x: 1 }],
		},
	};
	const second = {
		revision: "9007199254740993",
		player: { ...first.player, nextCommand: 2, resources: { madeira: 91 } },
	};
	const patch = difference(first, second);
	assert.deepEqual(Object.keys(patch.changes), ["nextCommand", "resources"]);
	assert.deepEqual(merge(first, patch), second);
	assert.equal(merge(second, patch), second);
	assert.equal(merge(first, { ...patch, id: "b" }), null);
	assert.equal(merge(first, { ...patch, from: "0" }), null);
	assert.equal(merge(second, { ...patch, revision: "1" }), second);
});

test("limite deslizante independente por socket", () => {
	const allow = rateWindow();
	for (let i = 0; i < 20; i++) assert.ok(allow(990 + i));
	assert.equal(allow(1010), false);
	assert.equal(allow(1989), false);
	assert.ok(rateWindow()(1989));
	assert.ok(allow(1990));
	assert.equal(allow(1990), false);
});
