import { affinityLoad } from "./affinities.js";
import { motionMs } from "../../shared/src/protocol.js";
import { collectWater } from "./fishing.js";
import { rest } from "./config/energy.config.js";
import type { Player } from "./game.js";
import { logistics } from "./hauling.js";
import { capacity, grant } from "./economy.js";
import { bonuses } from "./config/progression.config.js";
import { maxEnergy, movementSpeed, traits, type Creature } from "./creatures.js";
import { navigation, neighbors } from "./navigation.js";
import { mining } from "./config/mining.config.js";
import { sourcesFor, banksFor } from "./world.js";

import {
	canReturnLoad,
	dropPoint,
	precision,
	substeps,
	collectionSteps,
	miningAmount,
	unloadStepsLeft,
	stepsPerCycle,
} from "./workTiming.js";
export { stepsPerCycle };
export function simulate(p: Player, cycles: number) {
	advance(p, cycles * stepsPerCycle, p.lastAction + p.workPhase * motionMs);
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
	const sites = [...sourcesFor(p), ...banks];
	const pathTo = (resource: SiteResource) =>
		route(sites.filter((s) => s.resource === resource).map(({ x, y }) => ({ x, y })));
	type SiteResource = (typeof sites)[number]["resource"];
	const paths = new Map<SiteResource, ReturnType<typeof route>>();
	for (const { resource } of sites)
		if (resource !== "cristal" && !paths.has(resource)) paths.set(resource, pathTo(resource));
	const minePath = p.mine ? pathTo("cristal") : null;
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

// Tickets are stored with each creature so a temporary harvest survives a reload.
export function queueMiner(p: Player, c: Creature) {
	if (c.mineOrder !== undefined) return;
	c.mineOrder =
		1 + Math.max(0, ...p.creatures.map((other) => other.mineOrder ?? 0));
}

function commonTask(
	p: Player,
	c: Creature,
	{ paths, storage }: ReturnType<typeof workRoutes>,
	limit: number,
) {
	let next: Creature["task"] = null;
	if (!storage(c.position, 0)) return null;
	for (const [resource, path] of paths) {
		if (
			p.resources[resource] >= limit ||
			(next && p.resources[resource] >= p.resources[next])
		)
			continue;
		if (path(c.position, 0)) next = resource;
	}
	return next;
}

function mineSpace(p: Player, limit: number) {
	let space = limit - p.resources.cristal;
	for (const { cargo } of p.creatures)
		if (cargo?.resource === "cristal") space -= cargo.amount;
	return space;
}

function hasMineTurn(p: Player, order: number, limit: number) {
	const stock = p.mine?.stock ?? 0;
	if (!stock) return false;
	const space = mineSpace(p, limit);
	let reserved = 0;
	for (const other of p.creatures) {
		if (other.mineOrder !== undefined && other.mineOrder < order)
			reserved += affinityLoad(other, "cristal", miningAmount(other));
		if (reserved >= stock || reserved >= space) return false;
	}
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
		if (c.activity === "nesting" || p.adventure.run?.party.some(u => u.id === c.id)) continue;
		discardFullCargo(p, c, limit);
		if (p.resources.cristal >= limit) delete c.mineOrder;
		if (c.cargo || c.role !== "trabalhador" || !c.task) continue;
		if (p.resources[c.task] < limit) {
			if (c.activity === "full") c.activity = "walking";
			continue;
		}
		delete c.miningTicks;
		delete c.gatherAt;
		routes ??= workRoutes(p);
		let next: Creature["task"] = commonTask(p, c, routes, limit);
		if (
			!next &&
			p.resources.cristal < limit &&
			(p.mine?.stock || c.mineOrder !== undefined) &&
			routes.storage(c.position, 0) &&
			routes.minePath?.(c.position, 0)
		)
			next = "cristal";
		if (next) c.task = next;
		if (c.activity !== "resting") c.activity = next ? "walking" : "full";
	}
}

function recoverEnergy(c: Creature) {
	c.energy = Math.min(maxEnergy(c), c.energy + rest.ground);
}

function spendEnergy(c: Creature) {
	const every = traits[c.species].worker?.saveEvery;
	if (every) {
		c.energySpent = ((c.energySpent ?? 0) + 1) % every;
		if (!c.energySpent) return;
	}
	c.energy--;
	if (c.energy === 0) c.activity = "resting";
}

export function advance(p: Player, steps: number, from = Date.now() - steps * motionMs) {
	const routes = workRoutes(p);
	const { route, spawn, goals, storage, sites, paths, minePath } = routes;
	const cabins = p.buildings.filter((b) => b.type === "cabana");
	const cabinAt = (c: Creature) =>
		cabins.find((b) => b.x === c.position.x && b.y === c.position.y);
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
	// Older saves can have multiple sleepers in the same cabin.
	const availableCabins = new Set(cabins);
	for (const c of p.creatures) {
		if (c.activity === "nesting") continue;
		const cabin = c.activity === "resting" && cabinAt(c);
		if (cabin && availableCabins.delete(cabin)) continue;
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
			if (c.activity === "nesting" || p.adventure.run?.party.some(u => u.id === c.id)) continue;
			// Sleep takes priority over delivery, including fractional pickup phases.
			if (c.energy === 0 || c.activity === "resting") {
				c.activity = "resting";
				delete c.trail;
				if (c.energy < maxEnergy(c)) {
					if (work) {
						const gain = cabinAt(c) ? rest.cabin : rest.ground;
						c.energy = Math.min(maxEnergy(c), c.energy + gain);
					}
					continue;
				}
				if (cabinAt(c)) c.position = spawn(c.position) ?? c.position;
				c.activity = c.cargo ? "carrying" : "idle";
			}
			if (work && c.cargo?.phase && c.activity === "full" &&
				p.resources[c.cargo.resource] >= limit) recoverEnergy(c);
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
				deliver(c);
				spendEnergy(c);
				continue;
			}
			if (c.cargo) delete c.cargo.unloadSteps;
			if (c.destination && !c.cargo) {
				const target = c.destination;
				const key = `${target.x},${target.y}`;
				let manual = goals.get(key);
				if (!manual) {
					manual = route([target]);
					goals.set(key, manual);
				}
				const move = manual(c.position, movementSpeed(c));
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
				if (work) recoverEnergy(c);
				c.activity = "idle";
				continue;
			}
			if (c.transport && !c.cargo) {
				pickup(c, units, phase);
				if (c.cargo) spendEnergy(c);
				if (work && c.activity === "waiting") recoverEnergy(c);
				continue;
			}
			if (!c.cargo && c.task === "cristal" && p.resources.cristal < limit)
				queueMiner(p, c);
			if (!c.cargo && c.mineOrder !== undefined && p.resources.cristal < limit) {
				if (hasMineTurn(p, c.mineOrder, limit) && minePath?.(c.position, 0)) {
					c.task = "cristal";
				} else if (c.task === "cristal" || c.activity === "blocked") {
					const alternative = commonTask(p, c, routes, limit);
					if (!alternative) {
						if (work) recoverEnergy(c);
						c.activity = "depleted";
						continue;
					}
					delete c.miningTicks;
					c.task = alternative;
				}
			}
			const resource = c.cargo?.resource ?? c.task;
			if (!resource) {
				c.activity = "idle";
				continue;
			}
			const back = c.cargo && canReturnLoad(p, c, limit)
				? destination(c.cargo, storage, true)
				: undefined;
			if (p.resources[resource] >= limit && !back) {
				if (work) recoverEnergy(c);
				c.activity = "full";
				continue;
			}

			let path = c.cargo
				? back ?? destination(c.cargo, storage)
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
				} else if (c.mineOrder === undefined) delete c.gatherAt;
			}
			const move = path?.(c.position, phase && !c.cargo ? 0 : movementSpeed(c));
			if (!move) {
				c.activity = "blocked";
				continue;
			}
			if (move.trail.length > 1) {
				c.position = move.position;
				c.trail = move.trail;
				c.activity = c.cargo ? "carrying" : "walking";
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
			// Travel already elapsed during movement. Only work at a reached source.
			if (!collectionTick || c.cargo || !move.arrived) continue;
			// All crystal sites use the same colony reserve and extraction timer.
			if (resource === "cristal" && mine) {
				if (!mine.stock) {
					c.activity = "depleted";
					continue;
				}
				c.miningTicks = (c.miningTicks ?? 0) + 1;
				c.activity = "mining";
				if (c.miningTicks >= mining.extractionCycles) {
					// A partial final load still earns affinity. Only debit available crystals.
					const base = Math.min(miningAmount(c), mine.stock);
					const amount = Math.min(affinityLoad(c, "cristal", base), mineSpace(p, limit));
					mine.stock -= Math.min(amount, mine.stock);
					delete c.mineOrder;
					queueMiner(p, c);
					c.cargo = { resource, amount, ...(phase ? { phase } : {}) };
					delete c.miningTicks;
					c.activity = unloadStepsLeft(p, c) ? "unloading" : "carrying";
					spendEnergy(c);
				}
				continue;
			}
			if (!c.cargo) {
				if (resource === "agua") {
					const spring = sourcesFor(p).some((s) =>
						s.resource === "agua" && s.x === c.position.x && s.y === c.position.y);
					collectWater(p, c.id, spring ? "spring" : "lake", from + (i + 1) * motionMs / units);
				}
				c.cargo = {
					...(phase ? { phase } : {}),
					resource,
					amount: affinityLoad(c, resource,
						stats.load +
						(c.level - 1) * bonuses.evolution +
						(p.progress.research.includes("logistics") ? bonuses.logistics : 0)),
				};
				c.activity = unloadStepsLeft(p, c) ? "unloading" : "carrying";
				spendEnergy(c);
			}
		}
	}
}
