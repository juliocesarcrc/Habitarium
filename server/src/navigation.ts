import type { Player } from "./game.js";
import { size } from "../../shared/src/protocol.js";
import { terrainFor } from "./world.js";

type Point = { x: number; y: number };
const index = ({ x, y }: Point) => y * size + x;
export function neighbors({ x, y }: Point) {
	return [
		{ x: x - 1, y },
		{ x: x + 1, y },
		{ x, y: y - 1 },
		{ x, y: y + 1 },
	].filter((p) => p.x >= 0 && p.y >= 0 && p.x < size && p.y < size);
}

export function navigation(p: Player) {
	const terrain = terrainFor(p);
	const occupied = new Set(p.buildings.map(index));
	const free = (point: Point) =>
		terrain[point.y]?.[point.x] === "grass" && !occupied.has(index(point));
	// Reverse multi-source BFS. Each reachable cell points to its next step.
	function route(destinations: Point[]) {
		const next = new Map<number, Point>();
		const queue = destinations.filter(free);
		for (const goal of queue) next.set(index(goal), goal);
		for (const cell of queue) {
			for (const neighbor of neighbors(cell)) {
				if (!free(neighbor) || next.has(index(neighbor))) continue;
				next.set(index(neighbor), cell);
				queue.push(neighbor);
			}
		}
		return (start: Point, speed: number) => {
			if (!free(start)) return null;
			let position = start;
			const trail = [start];
			for (let step = 0; step <= speed; step++) {
				const target = next.get(index(position));
				if (!target) return null;
				const arrived = index(position) === index(target);
				if (arrived || step === speed) return { position, arrived, trail };
				position = target;
				trail.push(position);
			}
			return null;
		};
	}
	function spawn(origin: Point) {
		if (free(origin)) return origin;
		const available = terrain
			.flatMap((row, y) => row.map((_, x) => ({ x, y })))
			.filter(free);
		const distance = (pos: Point) =>
			Math.abs(pos.x - origin.x) + Math.abs(pos.y - origin.y);
		return available.sort((a, b) => distance(a) - distance(b))[0] ?? null;
	}
	return { route, spawn };
}
