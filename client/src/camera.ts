import { mapArt } from "./sprites.js";

type Point = { x: number; y: number };
type Group = Point & { ids: string[] };

export function pickCreature(
	groups: Group[],
	point: Point,
	active: string | null,
	cycle = true,
) {
	let best = Infinity,
		hit: Group | undefined;
	for (const group of groups) {
		const dx = point.x - group.x,
			dy = point.y - group.y;
		const d = Math.hypot(dx, dy);
		const counter = group.ids.length > 1 && Math.hypot(dx - 14, dy + 11) <= 9;
		if ((counter || d <= mapArt.creature.hitRadius) && d <= best) {
			best = d;
			hit = group;
		}
	}
	if (!hit) return;
	const { ids } = hit;
	if (!cycle) return active && ids.includes(active) ? active : ids[0];
	return ids[((active ? ids.indexOf(active) : -1) + 1) % ids.length];
}

export function mapPoint(
	x: number,
	y: number,
	rect: Pick<DOMRect, "left" | "top" | "width" | "height">,
	width: number,
	height: number,
) {
	return {
		x: ((x - rect.left) * width) / rect.width,
		y: ((y - rect.top) * height) / rect.height,
	};
}

// Keep the sprite buffer proportional to the viewport, not the zoomed map.
export function spriteView(
	view: Pick<DOMRect, "left" | "top" | "width" | "height">,
	map: Pick<DOMRect, "left" | "top" | "width" | "height">,
	density: number,
) {
	const ratio = Math.min(density, Math.sqrt(8_000_000 / (view.width * view.height)));
	const width = Math.max(1, Math.round(view.width * ratio));
	const height = Math.max(1, Math.round(view.height * ratio));
	const dx = width / view.width;
	const dy = height / view.height;
	return {
		width, height,
		scaleX: map.width * dx / 960,
		scaleY: map.height * dy / 650,
		x: (map.left - view.left) * dx,
		y: (map.top - view.top) * dy,
	};
}

export function setupCamera(
	canvas: HTMLCanvasElement,
	redraw: () => void,
	select: (point: Point) => void,
	drag: {
		pick: (p: Point) => string | undefined;
		preview: (id: string, p: Point | null) => void;
		drop: (id: string, p: Point) => void;
	},
	context: (point: Point, screen: Point, held?: string) => boolean,
	toWorld: (point: Point) => Point = (point) => point,
) {
	const viewport = canvas.parentElement;
	const { width, height } = canvas;
	const reset = document.getElementById("reset");
	const ctx = canvas.getContext("2d");
	if (!viewport || !ctx || !reset) return;
	let zoom = 1;
	const pointers = new Map<number, Point>();
	let dragging = false;
	let held: string | undefined;
	let timer: number | undefined;
	const stopPress = () => {
		window.clearTimeout(timer);
		timer = undefined;
	};
	const local = (e: MouseEvent) =>
		toWorld(mapPoint(
			e.clientX,
			e.clientY,
			canvas.getBoundingClientRect(),
			width,
			height,
		));
	const cancel = () => {
		stopPress();
		if (held && dragging) drag.preview(held, null);
		held = undefined;
	};
	const change = (value: number, from?: Point, to = from) => {
		const bounds = viewport.getBoundingClientRect();
		const center = {
			x: bounds.left + viewport.clientLeft + viewport.clientWidth / 2,
			y: bounds.top + viewport.clientTop + viewport.clientHeight / 2,
		};
		const anchor = from ?? center,
			target = to ?? center;
		const before = canvas.getBoundingClientRect();
		if (!before.width || !before.height) return;
		const focus = mapPoint(anchor.x, anchor.y, before, 1, 1);
		zoom = Math.max(1, Math.min(4, value));
		canvas.style.setProperty("--zoom", String(zoom));
		viewport.parentElement?.style.setProperty("--forest-zoom", String(zoom));
		reset.textContent = `${Math.round(zoom * 100)}% · ajustar`;
		viewport.classList.toggle("zoomed", zoom > 1);
		const after = canvas.getBoundingClientRect();
		viewport.scrollBy(
			after.left + focus.x * after.width - target.x,
			after.top + focus.y * after.height - target.y,
		);
	};
	// Keep terrain sharp when the window changes size, even before the first zoom.
	if (typeof ResizeObserver !== "undefined") {
		new ResizeObserver(() => {
			if (!canvas.clientWidth) return;
			const scale = Math.min(3, Math.ceil(canvas.clientWidth * window.devicePixelRatio / width));
			if (canvas.width === width * scale) return;
			canvas.width = width * scale;
			canvas.height = height * scale;
			ctx.scale(scale, scale);
			redraw();
		}).observe(canvas);
	}
	document
		.getElementById("in")
		?.addEventListener("click", () => change(zoom + 0.5));
	document
		.getElementById("out")
		?.addEventListener("click", () => change(zoom - 0.5));
	reset.onclick = () => change(1);
	canvas.addEventListener(
		"wheel",
		(e) => {
			if (e.ctrlKey || e.metaKey || !e.deltaY) return;
			const direction = Math.sign(e.deltaY);
			if ((direction > 0 && zoom === 1) || (direction < 0 && zoom === 4))
				return;
			e.preventDefault();
			const delta = e.deltaMode === 0 ? Math.min(100, Math.abs(e.deltaY)) : 100;
			change(zoom - (direction * delta) / 400, { x: e.clientX, y: e.clientY });
		},
		{ passive: false },
	);

	function gesture() {
		const [a, b] = pointers.values();
		return {
			center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
			distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
		};
	}
	canvas.addEventListener("contextmenu", (e) => {
		e.preventDefault();
		if (pointers.size > 1 || (pointers.size && dragging)) return;
		if (context(local(e), { x: e.clientX, y: e.clientY }, held)) {
			cancel();
			dragging = true;
		}
	});
	window.addEventListener("blur", stopPress);
	canvas.addEventListener("pointerdown", (e) => {
		if (e.button !== 0 || pointers.size >= 2) return;
		cancel();
		dragging = pointers.size > 0;
		if (!dragging) held = drag.pick(local(e));
		pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		canvas.setPointerCapture(e.pointerId);
		if (!dragging && e.pointerType === "touch") {
			timer = window.setTimeout(() => {
				if (context(local(e), { x: e.clientX, y: e.clientY }, held)) {
					cancel();
					dragging = true;
				}
			}, 550);
		}
	});
	canvas.addEventListener("pointermove", (e) => {
		const last = pointers.get(e.pointerId);
		if (!last) return;
		const next = { x: e.clientX, y: e.clientY };
		const dx = last.x - next.x,
			dy = last.y - next.y;
		if (!dragging && Math.hypot(dx, dy) < 5) return;
		stopPress();
		dragging = true;
		viewport.classList.add("dragging");
		if (held) {
			pointers.set(e.pointerId, next);
			drag.preview(held, local(e));
			return;
		}
		const prev = pointers.size === 2 ? gesture() : null;
		pointers.set(e.pointerId, next);
		if (prev) {
			const now = gesture();
			change((zoom * now.distance) / prev.distance, prev.center, now.center);
		} else viewport.scrollBy(dx, dy);
	});
	const end = (e: PointerEvent) => {
		if (!pointers.delete(e.pointerId)) return;
		const id = held;
		cancel();
		if (id && dragging && e.type === "pointerup") {
			const bounds = viewport.getBoundingClientRect();
			if (
				e.clientX >= bounds.left &&
				e.clientX < bounds.right &&
				e.clientY >= bounds.top &&
				e.clientY < bounds.bottom
			)
				drag.drop(id, local(e));
		}
		if (!pointers.size) viewport.classList.remove("dragging");
	};
	window.addEventListener("keydown", (e) => {
		if (e.key === "Escape") cancel();
	});
	canvas.addEventListener("pointerup", end);
	canvas.addEventListener("pointercancel", end);
	canvas.addEventListener("lostpointercapture", end);
	canvas.addEventListener("click", (e) => {
		if (!dragging) select(local(e));
	});
}

// Each consecutive pair is a real edge from the server's pathfinder.
export function sampleTrail(trail: Point[], elapsed: number, duration: number) {
	const progress = Math.max(0, elapsed / duration) * (trail.length - 1);
	if (trail.length < 2 || progress >= trail.length - 1) return;
	const index = Math.floor(progress),
		t = progress - index;
	const a = trail[index],
		b = trail[index + 1];
	const { frames } = mapArt.walk;
	return {
		x: a.x + (b.x - a.x) * t,
		y: a.y + (b.y - a.y) * t,
		right: b.x - b.y > a.x - a.y,
		frame: frames[Math.floor(progress * frames.length) % frames.length],
	};
}
