import { affinityLoad } from "./affinities.js";
import { traits, type Creature, type Resource } from "./creatures.js";
import type { Player, Building } from "./game.js";
import { neighbors, type navigation } from "./navigation.js";
import {
	accepts,
	loadingTime,
	transportRules,
	transportSpace,
	unloadStepsLeft,
} from "./workTiming.js";

// Routes stay valid for one simulation batch. Stock is checked again on each step.
export function logistics(
	p: Player,
	route: ReturnType<typeof navigation>["route"],
	limit: number,
) {
	const depots = p.buildings.filter((b) => b.type === "deposito");
	const center = route(
		p.buildings.filter((b) => b.type === "centro").flatMap(neighbors),
	);
	const paths = new Map<Building, ReturnType<typeof route>>();
	const deliveries = new Map<string, ReturnType<typeof route>>();
	function destination(
		cargo: NonNullable<Creature["cargo"]>,
		storage: ReturnType<typeof route>,
		returning = false,
	) {
		if (cargo.fromDepot && !returning) return center;
		const available = depots.filter((b) => accepts(p, b, cargo, returning));
		if (!returning && available.length === depots.length) return storage;
		if (!available.length) return returning ? undefined : center;
		const key = (returning ? "return:" : "") +
			available.map((b) => `${b.x},${b.y}`).join(";");
		let path = deliveries.get(key);
		if (!path) {
			if (!returning)
				available.push(...p.buildings.filter((b) => b.type === "centro"));
			path = route(available.flatMap(neighbors));
			deliveries.set(key, path);
		}
		return path;
	}
	function pickup(c: Creature, units: number, phase: number) {
		const speed = traits[c.species].speed;
		if (!center(c.position, 0)) {
			c.activity = "blocked";
			delete c.pickup;
			return;
		}
		let selected:
			| {
					b: Building;
					resource: Resource;
					path: ReturnType<typeof route>;
					distance: number;
			  }
			| undefined;
		let blocked = false;
		for (const b of depots) {
			const distance =
				Math.abs(b.x - c.position.x) + Math.abs(b.y - c.position.y);
			const previous =
				c.pickup?.x === b.x && c.pickup.y === b.y ? c.pickup : undefined;
			if (!previous && selected && distance >= selected.distance) continue;
			const available = (r: Resource) =>
				(b.stock?.[r] ?? 0) > 0 && transportSpace(p, r, limit) > 0;
			const resource =
				previous && available(previous.resource)
					? previous.resource
					: (Object.keys(b.stock ?? {}) as Resource[]).find(available);
			if (!resource) continue;
			let path = paths.get(b);
			if (!path) {
				path = route(neighbors(b));
				paths.set(b, path);
			}
			if (!path(c.position, 0)) {
				blocked = true;
				continue;
			}
			selected = { b, resource, path, distance };
			if (previous) break;
		}
		if (!selected) {
			delete c.pickup;
			c.activity = blocked ? "blocked" : "waiting";
			return;
		}
		const { b, resource, path } = selected;
		const move = path(c.position, phase === 0 ? speed : 0);
		if (!move || !b.stock) return;
		const { x, y } = b;
		if (move.trail.length > 1) {
			c.position = move.position;
			c.trail = move.trail;
			delete c.pickup;
		}
		if (!move.arrived) {
			c.activity = "walking";
			return;
		}
		if (c.pickup?.x !== x || c.pickup.y !== y || c.pickup.resource !== resource)
			c.pickup = { x, y, resource, elapsed: 0 };
		c.activity = "loading";
		// Arrival ends the walking step. Loading starts on the next simulation step.
		if (move.trail.length > 1) return;
		c.pickup.elapsed = (Math.round(c.pickup.elapsed * units) + 1) / units;
		if (c.pickup.elapsed < loadingTime(c)) return;
		const stock = b.stock[resource] ?? 0;
		const amount = Math.min(
			stock,
			transportSpace(p, resource, limit),
			affinityLoad(c, resource, transportRules[c.role === "carregador" ? "carregador" : "trabalhador"].amount),
		);
		if (amount === stock) delete b.stock[resource];
		else b.stock[resource] = stock - amount;
		c.cargo = {
			resource,
			amount,
			fromDepot: true,
			...(phase ? { phase } : {}),
		};
		delete c.pickup;
		c.activity = unloadStepsLeft(p, c) ? "unloading" : "carrying";
	}
	return { destination, pickup };
}
