import { motionMs } from "../../shared/src/protocol.js";
import { traits, type Creature, type Resource } from "./creatures.js";
import type { Player } from "./game.js";
import { mining } from "./config/mining.config.js";
import { depositBonus, capacity } from "./economy.js";
import { bonuses } from "./config/progression.config.js";
import { SPECIES } from "./catalog.js";
import { taskSeconds } from "./config/task-speed.config.js";

export const substeps = 10;
export function precision(p: Player) {
	return !Number.isInteger(p.workPhase) ||
		p.creatures.some(
			(c) =>
				(SPECIES[c.species].rarity !== "Comum" ||
					!!traits[c.species].worker?.gather) &&
				(c.role === "trabalhador" || c.role === "carregador"),
		) ||
		p.eggs.some(
			(e) =>
				e.readyAt !== null &&
				(SPECIES[e.species].rarity !== "Comum" ||
					!!traits[e.species].worker?.gather),
		)
		? substeps
		: 1;
}
export const stepsPerCycle = 10;

export function collectionSteps(c: Creature) {
	const seconds = taskSeconds(
		Math.max(
			1,
			stepsPerCycle - (c.level - 1) * bonuses.collectionStepsPerLevel,
		),
		SPECIES[c.species].rarity,
	);
	const reduction = traits[c.species].worker?.gather ?? 0;
	return Math.max(1, Math.round((seconds * (100 - reduction)) / 10)) / 10;
}

export const transportRules = {
	carregador: { amount: 12, seconds: [3, 2, 1] },
	trabalhador: { amount: 6, seconds: [10, 8, 6] },
};
export function transportAmount(c: Creature) {
	return c.role === "carregador"
		? traits[c.species].load
		: transportRules.trabalhador.amount;
}
export function miningAmount(c: Creature) {
	return mining.load + (traits[c.species].worker?.mining ?? 0);
}
export function loadingTime(c: Creature) {
	const { seconds } =
		transportRules[c.role === "carregador" ? "carregador" : "trabalhador"];
	return taskSeconds(
		seconds[Math.min(c.level, seconds.length) - 1],
		SPECIES[c.species].rarity,
	);
}
export function transportSpace(p: Player, resource: Resource, limit: number) {
	let free = limit - p.resources[resource];
	for (const { cargo } of p.creatures) {
		if (cargo?.fromDepot && cargo.resource === resource) free -= cargo.amount;
	}
	return free;
}

export function canReturnLoad(p: Player, c: Creature, limit: number) {
	if (
		!c.transport ||
		!c.cargo?.fromDepot ||
		p.resources[c.cargo.resource] < limit
	)
		return false;
	return p.buildings.some(
		(b) =>
			b.type === "deposito" &&
			(Object.keys(b.stock ?? {}) as Resource[]).some(
				(r) => (b.stock?.[r] ?? 0) > 0 && transportSpace(p, r, limit) > 0,
			),
	);
}

export function accepts(
	p: Player,
	b: Player["buildings"][number],
	cargo: NonNullable<Creature["cargo"]>,
	returning = false,
) {
	return (
		(b.type === "centro" && !returning) ||
		(b.type === "deposito" &&
			(!cargo.fromDepot || returning) &&
			(b.stock?.[cargo.resource] ?? 0) + cargo.amount <=
				depositBonus(p) * b.level)
	);
}
export function dropPoint(p: Player, c: Creature) {
	const cargo = c.cargo;
	if (!cargo) return;
	const returning = cargo.fromDepot && canReturnLoad(p, c, capacity(p));
	let deposit: Player["buildings"][number] | undefined;
	for (const b of p.buildings) {
		if (Math.abs(b.x - c.position.x) + Math.abs(b.y - c.position.y) !== 1)
			continue;
		if (!accepts(p, b, cargo, returning)) continue;
		if (b.type === "centro") return b;
		deposit = b;
	}
	return deposit;
}
export function unloadStepsLeft(p: Player, c: Creature) {
	if (!c.cargo || c.energy === 0 || c.activity === "resting") return 0;
	const point = dropPoint(p, c);
	if (point?.type === "centro")
		return c.cargo.fromDepot && p.resources[c.cargo.resource] >= capacity(p)
			? 0
			: 1;
	return point ? 2 - (c.cargo.unloadSteps ?? 0) : 0;
}

// Estimate active work only. A rest, an empty mine or a new order interrupts it.
export function workLeftMs(p: Player, c: Creature) {
	if (c.activity === "loading" && c.pickup)
		return Math.max(
			motionMs / substeps,
			Math.round((loadingTime(c) - c.pickup.elapsed) * motionMs),
		);
	if (c.activity === "unloading" && c.cargo) {
		const left = unloadStepsLeft(p, c);
		const elapsed =
			(Math.round(p.workPhase * substeps) - (c.cargo.phase ?? 0)) % substeps;
		return left
			? ((left * substeps - elapsed) * motionMs) / substeps
			: undefined;
	}
	if (!["gathering", "mining"].includes(c.activity) || !c.energy) return;
	let cycles = 1;
	if (c.activity === "mining") {
		if (!p.mine?.stock) return;
		cycles = mining.extractionCycles - (c.miningTicks ?? 0);
	}
	const interval = Math.round(collectionSteps(c) * motionMs);
	return cycles * interval - (Math.round(p.workPhase * motionMs) % interval);
}
