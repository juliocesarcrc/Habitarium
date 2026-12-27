import {
	refine,
	trade,
	study,
	evolve,
	initialProgress,
	claim,
	levelUp,
} from "./progression.js";

import { initialCombat, battle } from "./combat.js";
import { emptySocial } from "./social.js";
import { emptyExchange } from "./eggExchange.js";
import { xp } from "./progression.config.js";
import { randomInt } from "node:crypto";
import {
	type NestJob,
	sameSite,
	occupied,
	generationMs,
	finishNests,
	eggRarity,
	drawSpecies,
	inherit,
	egg,
	hatch,
	type Roll,
	type Egg,
} from "./breeding.js";
import { recipe, rules, SPECIES } from "./catalog.js";
export { SPECIES };
import { navigation } from "./navigation.js";
import { simulate } from "./work.js";
import { depositBonus, capacity, upgradeCost } from "./economy.js";
import { costs, grant, pay } from "./economy.js";
import { createMine, placement } from "./world.js";
import { individual, housing } from "./creatures.js";
import type { Action } from "../../shared/src/protocol.js";

export function newPlayer(id: string, name: string) {
	return {
		id,
		nextCommand: 1,
		exchange: emptyExchange(),
		social: emptySocial(),
		mine: createMine([{ x: 6, y: 6 }]),
		combat: initialCombat(),
		progress: initialProgress(),
		eggs: [] as Egg[],
		nests: [] as NestJob[],
		name: String(name || "Explorador").slice(0, 18),
		resources: { madeira: 120, pedra: 90, agua: 80, polen: 60, cristal: 8 },
		buildings: [{ type: "centro", x: 6, y: 6, level: 1 }],
		creatures: [
			individual("lumifox", 0),
			individual("mossling", 1),
			individual("aquafin", 2),
		],
		xp: 0,
		level: 1,
		lastAction: Date.now(),
	};
}
export type Player = ReturnType<typeof newPlayer>;
export function act(
	p: Player,
	action: Action,
	now = Date.now(),
	roll: Roll = randomInt,
) {
	let message: string | undefined;
	if (action.type === "incubate") {
		if (
			!p.buildings.some(
				(b) => b.type === "incubadora" && sameSite(b, action),
			) ||
			occupied(p, action)
		)
			return reject("Selecione uma incubadora livre.");
		const item = p.eggs.find((e) => e.id === action.egg);
		if (!item || item.readyAt !== null)
			return reject("Selecione um ovo guardado.");
		if (p.exchange.listings.some((o) => o.egg === item.id))
			return reject("Retire o anúncio antes de incubar.");
		item.incubator = { x: action.x, y: action.y };
		item.readyAt = now + rules.incubationMs[eggRarity(item)];
		message = "Incubação iniciada. Este ovo não pode mais ser trocado.";
	} else if (action.type === "battle") {
		const result = battle(p, action.encounter, action.team);
		if (!result) return reject("Confira a equipe e os requisitos do encontro.");
		message = result.won
			? result.reward
				? `Vitória! +${result.reward} XP.`
				: "Vitória no treino."
			: "Derrota. Tente outra equipe.";
	} else if (action.type === "trade") {
		if (!trade(p, action.day, now))
			return reject(
				"Verifique a oferta diária, os recursos e o espaço disponível.",
			);
		message = "Troca realizada.";
	} else if (action.type === "refine") {
		if (!refine(p)) return reject("Falta espaço ou recursos para refinar.");
		message = "Refino concluído.";
	} else if (action.type === "claim") {
		if (!claim(p, action.goal)) return reject("Objetivo indisponível.");
		message = "Recompensa recebida.";
	} else if (action.type === "research") {
		if (!study(p, action.project))
			return reject("Pesquisa indisponível ou recursos insuficientes.");
		message = "Pesquisa concluída.";
	} else if (action.type === "evolve") {
		if (!evolve(p, action.creature, action.target))
			return reject("Evolução indisponível ou recursos insuficientes.");
		message = "Criatura evoluída.";
	} else if (action.type === "assign") {
		const worker = p.creatures.find((c) => c.id === action.creature);
		if (worker?.role !== "trabalhador")
			return reject("Selecione um trabalhador da sua col\u00f4nia.");
		if (worker.activity === "nesting")
			return reject("Aguarde a conclusão do ninho.");
		if (action.task === "cristal" && !p.mine)
			return reject("Não há espaço para uma mina.");
		if (worker.task !== action.task) delete worker.miningTicks;
		worker.task = action.task;
		if (worker.activity !== "resting")
			worker.activity = worker.cargo
				? "carrying"
				: worker.task
					? "walking"
					: "idle";
		message = worker.cargo
			? "A nova tarefa come\u00e7a depois da entrega."
			: "Tarefa atualizada.";
	} else if (action.type === "build") {
		const { x, y, building } = action;
		const error = placement(p, action);
		if (error) return reject(error);
		if (!Object.hasOwn(costs, building) || !pay(p, costs[building]))
			return reject("Recursos insuficientes.");
		p.buildings.push({ type: building, x, y, level: 1 });
		p.xp += xp.build;
	} else if (
		action.type === "move" ||
		action.type === "upgrade" ||
		action.type === "remove"
	) {
		const b = p.buildings.find((b) => b.x === action.x && b.y === action.y);
		if (!b || !Object.hasOwn(costs, b.type))
			return reject("Selecione uma construção fora do centro.");
		if (occupied(p, b))
			return reject("Aguarde o término da geração ou incubação.");
		if (action.type === "move") {
			const error = placement(p, { x: action.toX, y: action.toY });
			if (error) return reject(error);
			b.x = action.toX;
			b.y = action.toY;
		} else if (action.type === "upgrade") {
			const cost = upgradeCost(b);
			if (!cost) return reject("Nível máximo atingido.");
			if (!pay(p, cost)) return reject("Recursos insuficientes.");
			b.level++;
			p.xp += xp.upgrade;
		} else {
			if (
				b.type === "deposito" &&
				Object.values(p.resources).some(
					(q) => q > capacity(p) - depositBonus(p) * b.level,
				)
			)
				return reject("Use o estoque excedente antes de remover o depósito.");
			if (
				b.type === "casa" &&
				p.creatures.length + p.eggs.length + p.nests.length >
					housing(p.buildings.filter((other) => other !== b))
			)
				return reject("Faltam vagas para remover esta casa.");
			p.buildings.splice(p.buildings.indexOf(b), 1);
		}
	} else if (action.type === "collect") {
		const amount = Math.min(
			20,
			8 + p.creatures.filter((c) => c.role === "trabalhador").length * 2,
		);
		if (!grant(p, { madeira: amount, pedra: Math.ceil(amount / 2), polen: 3 }))
			return reject("Inventário cheio.");
		p.xp += xp.collect;
	} else if (action.type === "fuse" || action.type === "breed") {
		const a = p.creatures.find((c) => c.id === action.first);
		const b = p.creatures.find((c) => c.id === action.second);
		if (!a || !b || a.id === b.id)
			return reject("Selecione duas criaturas diferentes.");
		if (
			p.creatures.length + p.eggs.length + p.nests.length >=
			housing(p.buildings)
		)
			return reject("Sem vaga. Construa ou melhore uma casa.");
		if (a.activity === "nesting" || b.activity === "nesting")
			return reject("Reprodutor ocupado no ninho.");
		if (action.type === "breed") {
			const nest = p.buildings.find(
				(v) => v.type === "ninho" && sameSite(v, action),
			);
			if (!nest || occupied(p, nest))
				return reject("Selecione um ninho livre.");
			if (rules.breeder && a.role !== rules.breeder && b.role !== rules.breeder)
				return reject(`Escolha ao menos um ${rules.breeder}.`);
			if (!pay(p, rules.eggCost))
				return reject("Recursos insuficientes para o ovo.");
			p.xp += rules.eggXp;
			const breeders = [a, b].filter((c) => c.role === rules.breeder);
			const finishesAt = now + generationMs(a.species, b.species, nest.level);
			const { x, y } = nest;
			p.nests.push({
				x,
				y,
				breeders: breeders.map((c) => c.id),
				startedAt: now,
				finishesAt,
				egg: egg(a, b, finishesAt, p.nextCommand, roll),
			});
			for (const c of breeders) {
				c.position = { x, y };
				c.activity = "nesting";
			}
			message =
				"Geração iniciada. O reprodutor ficará no ninho até o ovo ficar pronto.";
		} else {
			if (
				rules.requiredBuilding &&
				!p.buildings.some((b) => b.type === rules.requiredBuilding)
			)
				return reject(`Construa primeiro: ${rules.requiredBuilding}.`);
			const position = navigation(p).spawn(rules.spawn);
			if (!position) return reject("Sem terreno livre.");
			const distribution = recipe(a.species, b.species);
			if (!distribution) return reject("Par sem receita de fusão.");
			if (!pay(p, rules.fusionCost))
				return reject("Recursos insuficientes para fundir.");

			const species = drawSpecies(distribution, roll);
			const { genes, mutations } = inherit(a, b, roll);
			p.creatures.push({
				...individual(species, p.creatures.length),
				genes,
				origin: {
					method: "fuse",
					parents: [a.id, b.id],
					version: rules.version,
					mutations,
					cost: { ...rules.fusionCost },
					commandId: p.nextCommand,
					createdAt: now,
					bornAt: now,
				},
				position,
			});
			p.xp += rules.fusionXp;
			message = `Nasceu uma nova criatura: ${SPECIES[species].name}!`;
		}
	}
	levelUp(p);
	p.nextCommand++;
	p.lastAction = now;
	return { ok: true, message };
}
function reject(message: string) {
	return { ok: false, message };
}
export function produce(p: Player, cycles = 1) {
	simulate(p, cycles);
}
export const cycleMs = 10000;
const maxOfflineCycles = 60;
export function settle(p: Player, from: number, now: number) {
	const elapsed = Math.floor((now - from) / cycleMs);
	if (elapsed < 0) return from;
	const end = from + elapsed * cycleMs;
	let cursor = end - Math.min(elapsed, maxOfflineCycles) * cycleMs;
	// Process ticks ending at or before each birth before adding the new creature.
	const births = [
		...new Set(
			p.eggs
				.map((e) => e.readyAt)
				.filter((t): t is number => t !== null && t <= now),
		),
	].sort((a, b) => a - b);
	for (const time of births) {
		const steps = Math.floor((time - cursor) / cycleMs);
		if (steps > 0) {
			produce(p, steps);
			cursor += steps * cycleMs;
		}
		hatch(p, time);
	}
	if (end > cursor) produce(p, (end - cursor) / cycleMs);
	finishNests(p, now);
	return end;
}
