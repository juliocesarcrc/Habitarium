import { test } from "node:test";
import assert from "node:assert/strict";
import {
	mapPoint,
	pickCreature,
	sampleTrail,
	setupCamera,
	spriteView,
} from "../dist/client/src/camera.js";
test("toque longo mantém a criatura inicial e não dispara seleção ou arraste", (t) => {
	let timer,
		hit,
		visible = "a";
	const events = new EventTarget();
	globalThis.window = Object.assign(new EventTarget(), {
		setTimeout(fn) {
			timer = fn;
			return 1;
		},
		clearTimeout() {
			timer = undefined;
		},
	});
	globalThis.document = { getElementById: () => new EventTarget() };
	t.after(() => {
		delete globalThis.window;
		delete globalThis.document;
	});
	const canvas = Object.assign(events, {
		parentElement: { classList: { add() {}, remove() {} } },
		width: 960,
		height: 650,
		getContext: () => ({}),
		setPointerCapture() {},
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 480, height: 325 }),
	});
	setupCamera(
		canvas,
		() => {},
		() => assert.fail("clique após gesto"),
		{
			pick: () => visible,
			preview() {},
			drop: () => assert.fail("arraste após gesto"),
		},
		(point, screen, id) => {
			hit = { point, screen, id };
			return true;
		},
	);
	function fire(type, clientX = 100) {
		canvas.dispatchEvent(
			Object.assign(new Event(type), {
				pointerType: "touch",
				pointerId: 1,
				button: 0,
				clientX,
				clientY: 60,
			}),
		);
	}
	fire("pointerdown");
	visible = "b";
	timer();
	fire("pointerup");
	fire("click");
	assert.deepEqual(hit, {
		point: { x: 200, y: 120 },
		screen: { x: 100, y: 60 },
		id: "a",
	});
	fire("pointerdown");
	fire("pointermove", 120);
	assert.equal(timer, undefined);
	fire("pointercancel");
});
test("coordenadas do mapa independem do zoom, da rolagem e da resolução", () => {
	for (const zoom of [1, 1.5, 2.75, 4]) {
		const rect = { left: -217, top: 32, width: 480 * zoom, height: 325 * zoom };
		assert.deepEqual(
			mapPoint(rect.left + 224 * zoom, rect.top + 142 * zoom, rect, 960, 650),
			{ x: 448, y: 284 },
		);
	}
});
test("sprites usam a densidade da tela e acompanham o mapa ampliado após rolagem", () => {
	const view = { left: 10, top: 20, width: 960, height: 650 };
	const map = { left: -690, top: -480, width: 3840, height: 2600 };
	const layer = spriteView(view, map, 2);
	assert.equal(layer.width, 1920);
	assert.equal(layer.height, 1300);
	assert.equal(layer.scaleX, 8);
	assert.equal(layer.scaleY, 8);
	const click = mapPoint(240, 210, map, 960, 650);
	assert.equal(layer.x + click.x * layer.scaleX, (240 - view.left) * 2);
	assert.equal(layer.y + click.y * layer.scaleY, (210 - view.top) * 2);
	const large = spriteView(view, map, 5);
	assert.ok(large.width * large.height < 8_010_000);
});
test("seleção usa o sprite mais próximo, o contador e a ordem da pilha", () => {
	const groups = [
		{ x: 10, y: 10, ids: ["a", "b", "c"] },
		{ x: 42, y: 26, ids: ["d"] },
	];
	for (const [active, id] of [
		[null, "a"],
		["a", "b"],
		["b", "c"],
		["c", "a"],
		["d", "a"],
	]) {
		assert.equal(pickCreature(groups, { x: 10, y: 10 }, active), id);
	}
	assert.equal(pickCreature(groups, { x: 24, y: -1 }, "b"), "c");
	assert.equal(pickCreature(groups, { x: 42, y: 26 }, "b"), "d");
	assert.equal(pickCreature(groups, { x: 80, y: 80 }, "a"), undefined);
});
test("arraste leva o indivíduo visível e a animação segue as curvas do servidor", () => {
	const group = { x: 1, y: 2, ids: ["a", "b"] };
	assert.equal(pickCreature([group], group, "a", false), "a");
	assert.equal(pickCreature([group], group, "b", false), "b");
	const route = [
		{ x: 2, y: 2 },
		{ x: 3, y: 2 },
		{ x: 3, y: 3 },
	];
	assert.deepEqual(sampleTrail(route, 250, 1000), {
		x: 2.5,
		y: 2,
		right: true,
		frame: 2,
	});
	assert.deepEqual(sampleTrail(route, 750, 1000), {
		x: 3,
		y: 2.5,
		right: false,
		frame: 2,
	});
	assert.equal(sampleTrail(route, 1000, 1000), undefined);
});
