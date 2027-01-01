import { randomInt } from "node:crypto";
import { speciesStats } from "./config/species.config.js";
import { eggMarket } from "./config/reproduction.config.js";
import type { Player } from "./game.js";
import type { Creature } from "./creatures.js";
import {
	encounters,
	maxRounds,
	skills,
} from "./config/combat.config.js";

export function fighter(c: Creature) {
	const base = speciesStats[c.species];
	const growth = c.level - 1;
	const hp = base.hp + growth * 6 + (c.ivs?.hp ?? 0);
	return {
		skill: base.skill,
		critical: base.warrior?.critical ?? 0,
		dodge: base.warrior?.dodge ?? 0,
		id: c.id,
		maxHp: hp,
		hp,
		armor: base.armor + (c.ivs?.armor ?? 0),
		attack: base.attack + (c.ivs?.attack ?? 0) + growth * 2 + (c.role === "guerreiro" ? 2 : 0),
		ability: skills[base.skill],
	};
}
export function team(p: Player, ids: string[]) {
	if (!ids.length || ids.length > 3 || new Set(ids).size !== ids.length)
		return null;
	const members = p.creatures.filter(
		(c) => c.activity !== "nesting" && ids.includes(c.id),
	);
	if (members.length !== ids.length) return null;
	return members.map(fighter);
}

type Report = {
	encounter: string;
	team: string[];
	won: boolean;
	reward: number;
	commandId: number;
	rounds: { damage: number; received: number; remaining: number }[];
};
export function initialCombat() {
	return { cleared: [] as string[], last: null as Report | null };
}
function routes(p: Player) {
	const tower = Math.max(
		0,
		...p.buildings.filter((b) => b.type === "torre").map((b) => b.level),
	);
	return encounters.map((e) => {
		const key = encounters.find((k) => k.id === e.requires);
		const locked =
			e.defense && !tower
				? "Construa uma torre"
				: e.requires && !p.combat.cleared.includes(e.requires)
					? `Obtenha ${key?.loot}`
					: "";
		return {
			...e,
			locked,
			cover: e.defense ? tower * 2 : 0,
			cleared: p.combat.cleared.includes(e.id),
		};
	});
}
export function expedition(p: Player) {
	const paths = routes(p);
	return {
		paths,
		roster: p.creatures.map(fighter),
		treasures: paths.filter((r) => r.cleared).map((r) => r.loot),
	};
}
export function battle(p: Player, id: string, ids: string[], roll: (limit: number) => number = randomInt) {
	const enemy = routes(p).find((e) => e.id === id);
	const party = team(p, ids);
	if (!enemy || enemy.locked || !party) return null;
	const report: Report = {
		encounter: id,
		team: party.map((c) => c.id),
		won: false,
		reward: 0,
		commandId: p.nextCommand,
		rounds: [],
	};
	let remaining = enemy.hp;
	for (let turn = 1; turn <= maxRounds; turn++) {
		const front = party.find((c) => c.hp > 0);
		if (!front) break;
		const start = remaining;
		for (const member of party) {
			if (member.hp <= 0) continue;
			const bonus = member.skill === "strike" && turn % 2 === 0 ? 4 : 0;
			const critical = member.critical && roll(100) < member.critical;
			remaining = Math.max(
				0,
				remaining - Math.max(1, member.attack + bonus - enemy.armor) * (critical ? 2 : 1),
			);
			if (member.skill === "mend")
				member.hp = Math.min(member.hp + 4, member.maxHp);
			if (!remaining) break;
		}
		const shield = front.skill === "shell" ? 3 : 0;
		const received = remaining && !(front.dodge && roll(100) < front.dodge)
			? Math.min(
					front.hp,
					Math.max(1, enemy.attack - front.armor - shield - enemy.cover),
				)
			: 0;
		front.hp -= received;
		report.rounds.push({ damage: start - remaining, received, remaining });
		if (!remaining) {
			report.won = true;
			if (!p.combat.cleared.includes(id)) {
				p.combat.cleared.push(id);
				p.exchange.seals += eggMarket.firstWins[id] ?? 0;
				report.reward = enemy.xp;
				p.xp += report.reward;
			}
			break;
		}
	}
	p.combat.last = report;
	return report;
}
