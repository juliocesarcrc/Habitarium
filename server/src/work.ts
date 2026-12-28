import type { Player } from "./game.js";
import { capacity, grant } from "./economy.js";
import { bonuses } from "./progression.config.js";
import { traits } from "./creatures.js";
import { navigation, neighbors } from "./navigation.js";
import { mining } from "./mining.config.js";
import { sources } from "./world.js";

export const stepsPerCycle = 10;
export function simulate(p: Player, cycles: number) {
	advance(p, cycles * stepsPerCycle);
}

export function advance(p: Player, steps: number) {
	const { route, spawn } = navigation(p);
	const goals = new Map<string, ReturnType<typeof route>>();
	const storage = route(
		p.buildings
			.filter((b) => b.type === "centro" || b.type === "deposito")
			.flatMap(neighbors),
	);
	const paths = new Map(
		sources.map((s) => [s.resource, route([{ x: s.x, y: s.y }])]),
	);
	const mine = p.mine;
	const minePath = mine ? route([{ x: mine.x, y: mine.y }]) : null;
	const limit = capacity(p);
	for (const c of p.creatures) {
		if (c.activity === "nesting") continue;
		const start = spawn(c.position);
		if (start) c.position = start;
	}
	for (let i = 0; i < steps; i++) {
		p.workPhase = (p.workPhase + 1) % stepsPerCycle;
		const work = p.workPhase === 0;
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
		for (const c of p.creatures) {
			if (c.activity === "nesting") continue;
			const stats = traits[c.species];
			delete c.trail;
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
			if (!c.cargo && (c.role !== "trabalhador" || !c.task)) {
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
			const resource = c.cargo?.resource ?? c.task;
			if (!resource) {
				c.activity = "idle";
				continue;
			}
			if (p.resources[resource] >= limit) {
				c.activity = "full";
				continue;
			}

			const path = c.cargo
				? storage
				: resource === "cristal"
					? minePath
					: paths.get(resource);
			const move = path?.(c.position, stats.speed);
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
			if (move.arrived && c.travelCost)
				c.activity = c.cargo
					? "unloading"
					: resource === "cristal"
						? "mining"
						: "gathering";
			if (!work) continue;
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
					c.cargo = { resource, amount };
					delete c.miningTicks;
					c.activity = "carrying";
				}
				continue;
			}
			if (!c.cargo) {
				c.cargo = {
					resource,
					amount:
						stats.load +
						(c.level - 1) * bonuses.evolution +
						(p.progress.research.includes("logistics") ? bonuses.logistics : 0),
				};
				c.activity = "carrying";
			} else {
				const delivered = grant(p, { [resource]: c.cargo.amount });
				c.cargo.amount -= delivered;
				if (c.cargo.amount === 0) {
					c.cargo = null;
					c.activity = c.task || c.destination ? "walking" : "idle";
				} else c.activity = "full";
			}
		}
	}
}
