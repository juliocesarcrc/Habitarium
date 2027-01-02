import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
	sheets,
	buildingSheet,
	mapArt,
	appearances,
	creatureSkin,
	spriteFrame,
} from "../dist/client/src/sprites.js";
import { loadArt, paint } from "../dist/client/src/art.js";
import { sampleTrail, pickCreature } from "../dist/client/src/camera.js";
import { SPECIES, rules, historicalSpecies } from "../dist/server/src/catalog.js";
import { costs } from "../dist/server/src/economy.js";
import { sources, terrainFor } from "../dist/server/src/world.js";
import { rarities } from "../dist/shared/src/protocol.js";

function png(id) {
	const data = readFileSync(
		new URL(`../client/assets/${id}.png`, import.meta.url),
	);
	assert.equal(data.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
	assert.equal(data[25], 6, "PNG RGBA");
	return [data.readUInt32BE(16), data.readUInt32BE(20)];
}
test("o centro de seleção acompanha a caminhada e a pose de repouso", () => {
	const { creature, walk } = mapArt;
	const group = { x: 0, y: creature.centerY, ids: ["a"] };
	assert.equal(pickCreature([group], { x: 0, y: creature.sleepPivotY }, null), "a");
	assert.equal(pickCreature([group], { x: creature.hitRadius + 1, y: group.y }, null), undefined);
	const path = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
	const phases = [0, 1, 2, 3].map((i) => sampleTrail(path, i * walk.durationMs / 4, walk.durationMs).frame);
	assert.deepEqual(phases, [0, 1, 2, 1]);
	assert.equal(sampleTrail(path, walk.durationMs, walk.durationMs), undefined);
});

test("carrega as folhas em lote, isola falhas e reutiliza os recortes", async (t) => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "Image");
	t.after(() => {
		if (original) Object.defineProperty(globalThis, "Image", original);
		else delete globalThis.Image;
	});
	const warnings = t.mock.method(console, "warn", () => {});
	globalThis.Image = class {
		async decode() {
			const id = this.src.split("/").pop().split(".")[0];
			if (id === "terrain") throw Error("indisponível");
			[this.naturalWidth, this.naturalHeight] = png(id);
			if (id === "icons") this.naturalWidth--;
		}
	};
	const redraw = t.mock.fn();
	await loadArt(redraw);
	assert.equal(redraw.mock.callCount(), 1);
	assert.equal(warnings.mock.callCount(), 2);
	const ctx = { drawImage: t.mock.fn() };
	assert.equal(paint(ctx, "terrain", "grass", 0, 0, 32), false);
	assert.equal(paint(ctx, "icons", "agua", 0, 0, 32), false);
	assert.equal(paint(ctx, "creatures", "Bjorn", 0, 0, 32), true);
	assert.equal(ctx.drawImage.mock.callCount(), 1);
	for (const [sheet, id] of [["creatures", "Bruce"], ...[0, 1, 2].map(i => ["walking", `bruce-${i}`])]) {
		assert.equal(paint(ctx, sheet, id, 0, 0, 32), true);
		const [image, x, y] = ctx.drawImage.mock.calls.at(-1).arguments;
		assert.equal(image.src, "/assets/bruce.png");
		const expected = spriteFrame("bruce", id.toLowerCase());
		assert.deepEqual([x, y], [expected.x, expected.y]);
	}
	const rect = spriteFrame("walking", "bjorn-0");
	assert.ok(Object.isFrozen(rect));
	assert.equal(spriteFrame("walking", "bjorn-0"), rect);
});
test("catálogo de aparências cobre as espécies e impede variantes de outra classe ou raridade", () => {
	assert.deepEqual(
		Object.keys(appearances).sort(),
		Object.keys(SPECIES).sort(),
	);
	const seen = new Set();
	for (const [id, entry] of Object.entries(appearances)) {
		assert.equal(entry.role, rules.fixedRoles[id]);
		assert.equal(entry.rarity, SPECIES[id].rarity);
		const portrait = [...historicalSpecies].find(([, current]) => current === id)?.[0];
		if (id !== "Bruce") assert.deepEqual(png(`creatures/${portrait}`), [192, 192]);
		for (const skin of entry.skins) {
			assert.ok(!seen.has(skin));
			seen.add(skin);
			assert.equal(creatureSkin(id, skin), skin);
			if (skin === "bruce") continue;
			const row = sheets.creatures.ids.indexOf(skin);
			for (const phase of [0, 1, 2]) {
				const frame = spriteFrame("walking", `${skin}-${phase}`);
				assert.equal(frame.x, phase * sheets.walking.width);
				assert.equal(frame.y, row * sheets.walking.height);
			}
		}
		for (const skin of [...sheets.creatures.ids, "bruce", "inexistente"]) {
			if (!entry.skins.includes(skin))
				assert.equal(creatureSkin(id, skin), entry.skins[0]);
		}
	}
	assert.deepEqual(seen, new Set([...sheets.creatures.ids, "bruce"]));
});
test("folhas de sprites cobrem o mapa, as fontes e as raridades com quadros distintos", () => {
	for (const [name, sheet] of Object.entries(sheets)) {
		const { ids, columns, width, height } = sheet;
		const expected = [
			columns * width,
			Math.ceil(ids.length / columns) * height,
		];
		if (name === "terrain") {
			const xml = readFileSync(
				new URL("../client/assets/terrain.svg", import.meta.url),
				"utf8",
			);
			assert.ok(xml.includes(`width="${expected[0]}" height="${expected[1]}"`));
		} else assert.deepEqual(png(name), expected);
		assert.equal(new Set(ids).size, ids.length);
		for (const [i, id] of ids.entries()) {
			assert.deepEqual(spriteFrame(name, id), {
				x: (i % columns) * width,
				y: Math.floor(i / columns) * height,
				width,
				height,
			});
		}
		assert.equal(spriteFrame(name, "inexistente"), undefined);
	}
	for (const tile of new Set(terrainFor({ buildings: [] }).flat()))
		assert.ok(spriteFrame("terrain", tile));
	for (const id of ["centro", ...Object.keys(costs)])
		assert.ok(spriteFrame(buildingSheet(id), id));
	for (const id of ["cristal", ...sources.map((s) => s.resource)]) {
		assert.ok(spriteFrame("colony", id));
		assert.ok(spriteFrame("icons", id));
	}
	for (const rarity of rarities) assert.ok(spriteFrame("eggs", rarity));
});

test("cada raridade possui arte para as quatro classes", () => {
	for (const rank of rarities)
		assert.deepEqual(
			new Set(
				Object.values(appearances)
					.filter((s) => s.rarity === rank)
					.map((s) => s.role),
			),
			new Set(["carregador", "trabalhador", "reprodutor", "guerreiro"]),
		);
});
