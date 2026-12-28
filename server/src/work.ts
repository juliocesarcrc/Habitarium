import type { Player } from "./game.js";
import { logistics } from "./hauling.js";
import { capacity, grant } from "./economy.js";
import { bonuses } from "./config/progression.config.js";
import { traits, type Creature } from "./creatures.js";
import { navigation, neighbors } from "./navigation.js";
import { mining } from "./config/mining.config.js";
import { sources, banksFor } from "./world.js";

import {
	dropPoint,
	precision,
	substeps,
	collectionSteps,
	unloadStepsLeft,
	stepsPerCycle,
} from "./workTiming.js";
export { stepsPerCycle };
export function simulate(p: Player, cycles: number) {
	advance(p, cycles * stepsPerCycle);
}

function workRoutes(p: Player) {
	const { route, spawn, terrain } = navigation(p);
	const goals = new Map<string, ReturnType<typeof route>>();
	const storage = route(
		p.buildings
			.filter((b) => b.type === "centro" || b.type === "deposito")
			.flatMap(neighbors),
	);
	const banks = banksFor(p, terrain);
	const base = p.sites ?? sources;
	const sites = [...base, ...banks];
	const paths = new Map(
		base.map((s) => [
			s.resource,
			route(
				sites
					.filter((b) => b.resource === s.resource)
					.map(({ x, y }) => ({ x, y })),
			),
		]),
	);
	const mine = p.mine;
	const minePath = mine ? route([{ x: mine.x, y: mine.y }]) : null;
	return { route, spawn, goals, storage, sites, paths, minePath };
}

export function discardFullCargo(p: Player, c: Creature, limit = capacity(p)) {
	if (!c.cargo || c.cargo.fromDepot || p.resources[c.cargo.resource] < limit)
		return false;
	c.cargo = null;
	if (c.activity !== "resting")
		c.activity = c.task || c.transport || c.destination ? "walking" : "idle";
	return true;
}

// Recheck all workers when a delivery fills a store, including those already
// processed in this tick. Keep outstanding travel costs and explicit pauses.
export function redirectFullWorkers(
	p: Player,
	routes?: ReturnType<typeof workRoutes>,
	limit = capacity(p),
) {
	for (const c of p.creatures) {
		if (c.activity === "nesting") continue;
		discardFullCargo(p, c, limit);
		if (c.cargo || c.role !== "trabalhador" || !c.task) continue;
		if (p.resources[c.task] < limit) {
			if (c.activity === "full") c.activity = "walking";
			continue;
		}
		delete c.miningTicks;
		delete c.gatherAt;
		routes ??= workRoutes(p);
		const { paths, storage, minePath } = routes;
		let next: Creature["task"] = null;
		if (storage(c.position, 0)) {
			for (const [resource, path] of paths) {
				if (
					p.resources[resource] >= limit ||
					(next && p.resources[resource] >= p.resources[next])
				)
					continue;
				if (path(c.position, 0)) next = resource;
			}
			if (
				!next &&
				p.resources.cristal < limit &&
				p.mine?.stock &&
				minePath?.(c.position, 0)
			)
				next = "cristal";
		}
		if (next) c.task = next;
		if (c.activity !== "resting") c.activity = next ? "walking" : "full";
	}
}

export function advance(p: Player, steps: number) {
	const routes = workRoutes(p);
	const { route, spawn, goals, storage, sites, paths, minePath } = routes;
	const mine = p.mine;
	const limit = capacity(p);
	const { destination, pickup } = logistics(p, route, limit);
	function deliver(c: Creature) {
		if (!c.cargo) return;
		const { resource, amount } = c.cargo;
		const point = dropPoint(p, c);
		if (point?.type === "deposito") {
			point.stock ??= {};
			point.stock[resource] = (point.stock[resource] ?? 0) + amount;
		} else {
			const added = grant(p, { [resource]: amount });
			if (c.cargo.fromDepot && added < amount) {
				c.cargo.amount -= added;
				c.activity = "full";
				redirectFullWorkers(p, routes, limit);
				return;
			}
		}
		c.cargo = null;
		c.activity = c.task || c.transport || c.destination ? "walking" : "idle";
		if (p.resources[resource] >= limit) redirectFullWorkers(p, routes, limit);
	}
	for (const c of p.creatures) {
		if (c.activity === "nesting") continue;
		const start = spawn(c.position);
		if (start) c.position = start;
	}
	const units = Number.isInteger(steps) ? precision(p) : substeps;
	const start = Math.round(p.workPhase * units);
	for (let i = 0; i < Math.round(steps * units); i++) {
		const instant = start + i + 1;
		p.workPhase = instant / units;
		const phase = instant % units;
		const work = p.workPhase % stepsPerCycle === 0;
		if (mine && work) {
			mine.stock = Math.min(mine.stock, mining.capacity);
			if (
				mine.stock < mining.capacity &&
				++mine.elapsed >= mining.regenerationCycles
			) {
				mine.stock = Math.min(
					mining.capacity,
					mine.stock + mining.regenerationAmount,
				);
				mine.elapsed = 0;
			}
			if (mine.stock === mining.capacity) mine.elapsed = 0;
		}
		if ((i === 0 && !phase) || work) redirectFullWorkers(p, routes, limit);
		for (const c of p.creatures) {
			if (c.activity === "nesting") continue;
			// Movement and unloading keep their one-second cadence, including after a fractional pickup.
			const collectionTick =
				c.task && instant % Math.round(collectionSteps(c) * units) === 0;
			if (
				c.cargo
					? phase !== (c.cargo.phase ?? 0)
					: phase && !c.transport && !collectionTick
			)
				continue;
			const stats = traits[c.species];
			if (!phase || c.cargo) delete c.trail;
			// Only count full steps spent next to a delivery point, never the arrival step.
			const remaining = unloadStepsLeft(p, c);
			if (c.cargo && remaining > 1) {
				c.cargo.unloadSteps = (c.cargo.unloadSteps ?? 0) + 1;
				c.activity = "unloading";
				continue;
			}
			if (c.cargo && remaining === 1) {
				const cost = c.travelCost ?? 1;
				const paid = Math.min(c.energy, cost);
				c.energy -= paid;
				if (paid < cost) c.travelCost = cost - paid;
				else delete c.travelCost;
				deliver(c);
				continue;
			}
			if (c.cargo) delete c.cargo.unloadSteps;
			// A pause cannot erase the cost of an automatic trip already taken.
			if (work && c.travelCost && !c.task && !c.cargo && c.energy > 0) {
				c.energy--;
				if (--c.travelCost === 0) delete c.travelCost;
				if (!c.destination) continue;
			}
			if (c.destination && !c.cargo) {
				const target = c.destination;
				const key = `${target.x},${target.y}`;
				let manual = goals.get(key);
				if (!manual) {
					manual = route([target]);
					goals.set(key, manual);
				}
				const move = manual(c.position, stats.speed);
				if (!move) {
					delete c.destination;
					c.activity = "blocked";
					continue;
				}
				c.trail = move.trail;
				c.position = move.position;
				c.activity = move.arrived ? "idle" : "walking";
				if (move.arrived) delete c.destination;
				continue;
			}
			// A reclassified worker may finish delivering its last load.
			if (!c.cargo && !c.transport && (c.role !== "trabalhador" || !c.task)) {
				if (work) c.energy = Math.min(stats.energy, c.energy + 4);
				c.activity = "idle";
				continue;
			}
			if (
				c.energy === 0 ||
				(c.activity === "resting" && c.energy < stats.energy)
			) {
				if (work) c.energy = Math.min(stats.energy, c.energy + 4);
				c.activity = "resting";
				continue;
			}
			if (c.transport && !c.cargo) {
				pickup(c, units, phase);
				continue;
			}
			const resource = c.cargo?.resource ?? c.task;
			if (!resource) {
				c.activity = "idle";
				continue;
			}
			if (p.resources[resource] >= limit) {
				c.activity = "full";
				continue;
			}

			let path = c.cargo
				? destination(c.cargo, storage)
				: resource === "cristal"
					? minePath
					: paths.get(resource);
			if (!c.cargo && c.gatherAt) {
				const target = c.gatherAt;
				if (
					sites.some(
						(b) =>
							b.x === target.x && b.y === target.y && b.resource === resource,
					)
				) {
					const key = `${target.x},${target.y}`;
					if (!goals.has(key)) goals.set(key, route([target]));
					path = goals.get(key);
				} else delete c.gatherAt;
			}
			const move = path?.(c.position, phase && !c.cargo ? 0 : stats.speed);
			if (!move) {
				c.activity = "blocked";
				continue;
			}
			// Each leg still costs a work cycle per speed-sized step, even when
			// the visible trip finishes before the next production boundary.
			if (move.trail.length > 1) {
				c.position = move.position;
				c.trail = move.trail;
				c.activity = c.cargo ? "carrying" : "walking";
				c.travelCost = (c.travelCost ?? 0) + 1;
			}
			if (move.arrived) {
				c.activity = c.cargo
					? "unloading"
					: resource === "cristal"
						? mine?.stock
							? "mining"
							: "depleted"
						: "gathering";
				if (c.cargo) continue;
			}
			const tick = c.cargo
				? Math.floor(p.workPhase) % stepsPerCycle === 0
				: collectionTick;
			if (!tick) continue;
			if (c.travelCost) {
				c.energy--;
				c.travelCost--;
				if (c.travelCost) continue;
				delete c.travelCost;
				if (!move.arrived) continue;
				if (resource === "cristal" && !c.cargo) {
					c.activity = "mining";
					continue;
				}
			} else if (resource !== "cristal" || c.cargo) {
				c.energy--;
			}
			if (
				resource === "cristal" &&
				!c.cargo &&
				mine &&
				c.position.x === mine.x &&
				c.position.y === mine.y
			) {
				if (!mine.stock) {
					c.activity = "depleted";
					continue;
				}
				c.energy--;
				c.miningTicks = (c.miningTicks ?? 0) + 1;
				c.activity = "mining";
				if (c.miningTicks >= mining.extractionCycles) {
					const amount = Math.min(mining.load, mine.stock);
					mine.stock -= amount;
					c.cargo = { resource, amount, ...(phase ? { phase } : {}) };
					delete c.miningTicks;
					c.activity = unloadStepsLeft(p, c) ? "unloading" : "carrying";
				}
				continue;
			}
			if (!c.cargo) {
				c.cargo = {
					...(phase ? { phase } : {}),
					resource,
					amount:
						stats.load +
						(c.level - 1) * bonuses.evolution +
						(p.progress.research.includes("logistics") ? bonuses.logistics : 0),
				};
				c.activity = unloadStepsLeft(p, c) ? "unloading" : "carrying";
			}
		}
	}
}
