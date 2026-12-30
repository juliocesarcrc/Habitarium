import type { Species } from "./catalog.js";
import type { Player } from "./game.js";

import { capacity, pay } from "./economy.js";
import {
	colonyLevelCost,
	refining,
	missions,
	weeklyMission,
	fairs,
	research,
	evolutionRoles,
	evolution,
	goals,
	unlocks,
	xp,
} from "./config/progression.config.js";

// Segunda-feira às 00h de Brasília (UTC-3). A época Unix começou numa quinta.
function calendar(now: number) {
	const day = Math.floor((now - 3 * 3600000) / 86400000);
	return { day, week: Math.floor((day + 3) / 7) };
}
type Patrol = {
	week: number;
	day: number;
	wins: string[];
	days: number;
	claimed: boolean;
};

export function recordVictory(p: Player, encounter: string, now: number) {
	const { day, week } = calendar(now);
	let patrol = p.progress.patrol;
	if (!patrol || patrol.week < week) {
		patrol = { day, week, wins: [], days: 0, claimed: false };
		p.progress.patrol = patrol;
	}
	if (day < patrol.day || patrol.days >= weeklyMission.days) return;
	if (day !== patrol.day) {
		patrol.day = day;
		patrol.wins = [];
	}
	if (patrol.wins.includes(encounter)) return;
	patrol.wins.push(encounter);
	if (patrol.wins.length === weeklyMission.encounters) patrol.days++;
}

function patrolView(p: Player, now: number) {
	const { day, week } = calendar(now);
	const current = p.progress.patrol?.week === week ? p.progress.patrol : null;
	const daysDone = current?.days ?? 0;
	return {
		...weeklyMission,
		id: `patrol_${week}`,
		daysDone,
		today: current?.day === day ? current.wins : [],
		completed: daysDone >= weeklyMission.days,
		claimed: current?.claimed ?? false,
	};
}

export function initialProgress() {
	return { patrol: null as Patrol | null, discoveries: [] as Species[], completedMissions: [] as string[], lastFair: -1, research: [] as string[], claimed: [] as string[] };
}
function colonyUpgrade(level: number) {
	return {
		target: level + 1,
		requiredXp: level * xp.level,
		cost: Object.fromEntries(Object.entries(colonyLevelCost).map(
			([key, amount]) => [key, amount * level],
		)),
	};
}

export function levelUp(p: Player, target: number) {
	const offer = colonyUpgrade(p.level);
	if (target !== offer.target || p.xp < offer.requiredXp || !pay(p, offer.cost))
		return false;
	p.xp -= offer.requiredXp;
	p.level = target;
	return true;
}
export function objectives(p: Player) {
	const buildings = goals.map((goal) => ({
		...goal,
		completed: p.buildings.some((b) => b.type === goal.building),
		claimed: p.progress.claimed.includes(goal.id),
	}));
	return [
		...buildings,
		...missions.map((m) => ({
			...m,
			completed: p.progress.completedMissions.includes(m.id) || p.creatures.some((c) =>
				m.method === "evolve"
					? ["trabalhador", "carregador"].includes(c.role) && c.level > 1
					: c.origin?.method === m.method,
			),
			claimed: p.progress.claimed.includes(m.id),
		})),
	];
}
// A fusion removes individuals, but their discoveries and achievements remain.
export function rememberMilestones(p: Player) {
	p.progress.discoveries = [...new Set([
		...p.progress.discoveries, ...p.creatures.map((c) => c.species),
	])];
	const completed = objectives(p).filter((goal) => "method" in goal && goal.completed);
	p.progress.completedMissions = completed.map((goal) => goal.id);
}
export function claim(p: Player, id: string, now: number) {
	const patrol = patrolView(p, now);
	if (id === patrol.id) {
		if (!patrol.completed || patrol.claimed || !p.progress.patrol) return false;
		if (!Number.isSafeInteger(p.exchange.seals + patrol.seals)) return false;
		p.progress.patrol.claimed = true;
		p.exchange.seals += patrol.seals;
		p.xp += patrol.xp;
		return true;
	}
	const goal = objectives(p).find((g) => g.id === id);
	if (!goal?.completed || goal.claimed) return false;
	p.progress.claimed.push(id);
	p.xp += goal.xp;
	return true;
}
function eligible(p: Player, rule: { level: number; lab: number }) {
	return (
		p.level >= rule.level &&
		p.buildings.some((b) => b.type === "laboratorio" && b.level >= rule.lab)
	);
}
function projects(p: Player) {
	return Object.entries(research).map(([id, r]) => ({
		...r,
		id,
		done: p.progress.research.includes(id),
		available: eligible(p, r),
	}));
}
function stages(p: Player) {
	return evolution.map((r, i) => ({
		...r,
		target: i + 2,
		available: p.progress.research.includes("logistics") && eligible(p, r),
	}));
}
export function study(p: Player, id: string) {
	const r = projects(p).find((t) => t.id === id);
	if (!r?.available || r.done || !pay(p, r.cost)) return false;
	p.progress.research.push(id);
	p.xp += r.xp;
	return true;
}
export function evolve(p: Player, id: string, target: number) {
	const c = p.creatures.find((c) => c.id === id);
	const r = stages(p).find((t) => t.target === target);
	if (
		!c ||
		c.activity === "nesting" ||
		!evolutionRoles.includes(c.role) ||
		c.level + 1 !== target ||
		!r?.available ||
		!pay(p, r.cost)
	)
		return false;
	c.level = target;
	p.xp += r.xp;
	return true;
}
function refinery(p: Player) {
	const amount = p.level >= refining.level ? refining.efficient : refining.base;
	return {
		cost: refining.cost,
		amount,
		space: p.resources.cristal + amount <= capacity(p),
	};
}
export function refine(p: Player) {
	const offer = refinery(p);
	if (!offer.space || !pay(p, offer.cost)) return false;
	p.resources.cristal += offer.amount;
	return true;
}
function fair(p: Player, now: number) {
	const day = Math.floor(now / 86400000);
	return {
		...fairs[day % fairs.length],
		day,
		claimed: p.progress.lastFair >= day,
		space: p.resources.cristal < capacity(p),
	};
}
export function trade(p: Player, day: number, now: number) {
	const event = fair(p, now);
	if (day !== event.day || event.claimed || !event.space || !pay(p, event.cost))
		return false;
	p.progress.lastFair = day;
	p.resources.cristal++;
	p.xp += event.xp;
	return true;
}
export function progressionView(p: Player, now = Date.now()) {
	const offer = colonyUpgrade(p.level);
	return {
		weekly: patrolView(p, now),
		colonyUpgrade: offer,
		fair: fair(p, now),
		refining: refinery(p),
		projects: projects(p),
		evolutionRoles,
		stages: stages(p),
		requiredXp: offer.requiredXp,
		objectives: objectives(p),
		unlocks: unlocks.map((u) => ({ ...u, active: p.level >= u.level })),
	};
}
