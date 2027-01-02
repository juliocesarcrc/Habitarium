import { drawIVs } from "./individualValues.js";
import { drawAffinities } from "./affinities.js";
import {
	refine,
	trade,
	study,
	evolve,
	initialProgress,
	rememberMilestones,
	recordVictory,
	claim,
	levelUp,
} from "./progression.js";

import { initialCombat, battle } from "./combat.js";
import { emptySocial } from "./social.js";
import { emptyExchange, expireListings } from "./eggExchange.js";
import { xp } from "./config/progression.config.js";
import { randomBytes, randomInt } from "node:crypto";
import { adventureAction, advanceAdventure, unavailable, initialAdventure } from "./exploration.js";
import {
	type NestJob,
	sameSite,
	occupied,
	generationMs,
	eggPrice,
	finishNests,
	eggRarity,
	fusionSpecies,
	inherit,
	egg,
	hatch,
	type Roll,
	type Egg,
} from "./breeding.js";
import { rules, SPECIES } from "./catalog.js";
export { SPECIES };
import { expand } from "./expansion.js";
import type { Patch } from "./world.js";
import { navigation, neighbors } from "./navigation.js";
import {
	advance,
	discardFullCargo,
	queueMiner,
	redirectFullWorkers,
	simulate,
	stepsPerCycle,
} from "./work.js";
import { buildingQuota, costs, pay, upgradeCost, upgradeDuration } from "./economy.js";
import {
	generateSites,
	removalReason,
	banksFor,
	placement,
	sourcesFor,
} from "./world.js";
import { individual, housing, maxEnergy, type Resource } from "./creatures.js";
import { precision, substeps } from "./workTiming.js";
import { motionMs, type Action } from "../../shared/src/protocol.js";

export type Building = {
	type: string;
	x: number;
	y: number;
	level: number;
	stock?: Partial<Record<Resource, number>>;
	upgradeEndsAt?: number;
};

export function newPlayer(id: string, name: string, roll: Roll = randomInt) {
	function founder(species: Parameters<typeof individual>[0], index: number) {
		const { affinities } = drawAffinities(SPECIES[species].rarity, roll);
		return individual(species, index, undefined, undefined, affinities, drawIVs(roll));
	}
	const player = {
		id,
		nextCommand: 1,
		tutorial: { page: "", finished: false } as { page: string; finished: boolean } | null,
		expansions: [] as Patch[],
		workPhase: 0,
		fishingSeed: randomBytes(16).toString("hex"),
		exchange: emptyExchange(),
		social: emptySocial(),
		combat: initialCombat(),
		progress: initialProgress(),
		adventure: initialAdventure(),
		eggs: [] as Egg[],
		nests: [] as NestJob[],
		name: String(name || "Explorador").slice(0, 18),
		resources: { madeira: 120, pedra: 90, agua: 80, polen: 60, cristal: 8 },
		buildings: [{ type: "centro", x: 6, y: 6, level: 1 }] as Building[],
		creatures: [
			founder("Lumifox", 0),
			founder("Musguito", 1),
			founder("Aquafin", 2),
		],
		xp: 0,
		level: 1,
		lastAction: Date.now(),
	};
	const { route, terrain } = navigation(player);
	const home = route([player.creatures[0].position]);
	return { ...player, ...generateSites(id, terrain, (pos) => !!home(pos, 0)) };
}
export type Player = ReturnType<typeof newPlayer>;
export function act(
	p: Player,
	action: Action,
	now = Date.now(),
	roll: Roll = randomInt,
): { ok: boolean; message: string | undefined } {
	if (action.type === "tutorial") {
		p.tutorial = { page: action.page, finished: action.finished };
		p.nextCommand++;
		return { ok: true, message: undefined };
	}
	expireListings(p.exchange, now);
	let message: string | undefined;
	const involved = "creature" in action ? [action.creature] :
		"first" in action ? [action.first, action.second] : action.type === "battle" ? action.team : [];
	if (involved.some(id => unavailable(p, id, now))) return reject("Guerreiro em exploração ou recuperação.");
	if (action.type === "explore" || action.type === "field" || action.type === "unpack") {
		const result = adventureAction(p, action, now, roll);
		if (!result) return reject("Ordem indisponível. Confira a equipe, o posto e o mapa.");
		message = result.message;
	} else if (action.type === "levelUp") {
		if (!levelUp(p, action.target, now))
			return reject("Confira o nível, o XP e os materiais da colônia.");
		message = `Evolução da colônia para N${action.target} iniciada.`;
	} else if (action.type === "expand") {
		const result = expand(p, action, roll);
		if (!result.ok) return reject(result.message);
		message = result.message;
	} else if (action.type === "deleteEgg") {
		const index = p.eggs.findIndex((e) => e.id === action.egg);
		const egg = p.eggs[index];
		if (action.confirmed !== true || !egg || egg.readyAt !== null || egg.incubator)
			return reject("Confirme a exclusão de um ovo guardado.");
		if (p.exchange.listings.some((offer) => offer.egg === egg.id))
			return reject("Retire o anúncio antes de excluir o ovo.");
		p.eggs.splice(index, 1);
		message = "Ovo excluído. Uma vaga foi liberada.";
	} else if (action.type === "incubate") {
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
		const result = battle(p, action.encounter, action.team, roll);
		if (!result) return reject("Confira a equipe e os requisitos do encontro.");
		if (result.won) recordVictory(p, result.encounter, now);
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
		if (!refine(p, now)) return reject("Falta espaço ou recursos para refinar.");
		message = "Refino concluído.";
	} else if (action.type === "claim") {
		if (!claim(p, action.goal, now)) return reject("Objetivo indisponível.");
		message = "Recompensa recebida.";
	} else if (action.type === "research") {
		if (!study(p, action.project))
			return reject("Pesquisa indisponível ou recursos insuficientes.");
		message = "Pesquisa concluída.";
	} else if (action.type === "evolve") {
		if (!evolve(p, action.creature, action.target))
			return reject("Evolução indisponível ou recursos insuficientes.");
		message = "Criatura evoluída.";
	} else if (action.type === "walk") {
		const c = p.creatures.find((c) => c.id === action.creature);
		if (!c || c.activity === "nesting") return reject("Criatura indisponível.");
		const target = { x: action.x, y: action.y };
		const nav = navigation(p);
		const cabin = p.buildings.find((b) => b.type === "cabana" && sameSite(b, target));
		if (cabin) {
			if (p.creatures.some((other) => sameSite(other.position, cabin)))
				return reject("Cabana ocupada. Aguarde a criatura acordar.");
			if (c.energy >= maxEnergy(c)) return reject("Energia completa.");
			const start = nav.spawn(c.position);
			if (!start || !nav.route(neighbors(cabin))(start, 0))
				return reject("Sem acesso à cabana.");
			c.position = target;
			delete c.trail;
			delete c.pickup;
			if (c.cargo) delete c.cargo.unloadSteps;
			c.activity = "resting";
			p.nextCommand++;
			p.lastAction = now;
			return { ok: true, message: "Descansando na cabana até recuperar a energia." };
		}
		const path = nav.route([target])(c.position, 0);
		if (!path) return reject("Escolha uma célula de grama acessível.");
		const source = sourcesFor(p).find((s) => sameSite(s, target));
		if (source && c.role !== "trabalhador")
			return reject("Somente trabalhadores podem coletar.");
		const site =
			source ??
			(c.role === "trabalhador" &&
				banksFor(p, nav.terrain).find((s) => sameSite(s, target)));
		if (site) {
			const result = act(
				p,
				{ type: "assign", creature: c.id, task: site.resource },
				now,
				roll,
			);
			if (
				result.ok &&
				c.task === site.resource
			)
				c.gatherAt = target;
			return result;
		}
		discardFullCargo(p, c);
		delete c.gatherAt;
		delete c.transport;
		delete c.pickup;
		delete c.mineOrder;
		c.task = null;

		delete c.miningTicks;
		if (path.arrived && !c.cargo) delete c.destination;
		else c.destination = target;
		if (c.activity !== "resting" && c.activity !== "unloading")
			c.activity = c.cargo ? "carrying" : c.destination ? "walking" : "idle";
		message = c.cargo
			? "A criatura entregará a carga antes de seguir até o destino."
			: "Destino atualizado.";
	} else if (action.type === "assign") {
		const worker = p.creatures.find((c) => c.id === action.creature);
		if (
			!worker ||
			(worker.role !== "trabalhador" &&
				!(
					worker.role === "carregador" &&
					(action.task === null || action.task === "transporte")
				))
		)
			return reject("Selecione um trabalhador da sua col\u00f4nia.");
		if (worker.activity === "nesting")
			return reject("Aguarde a conclusão do ninho.");
		if (action.task === "cristal" && !p.mine)
			return reject("Não há espaço para uma mina.");
		if (action.task === "cristal") queueMiner(p, worker);
		else delete worker.mineOrder;
		const discarded = discardFullCargo(p, worker);
		if (worker.task !== action.task) {
			delete worker.miningTicks;
		}
		delete worker.destination;
		delete worker.gatherAt;
		delete worker.pickup;
		if (action.task === "transporte") {
			worker.transport = true;
			worker.task = null;
		} else {
			delete worker.transport;
			worker.task = action.task;
		}
		if (worker.activity !== "resting" && worker.activity !== "unloading")
			worker.activity = worker.cargo
				? "carrying"
				: worker.task || worker.transport
					? "walking"
					: "idle";
		message = worker.cargo
			? "A nova tarefa come\u00e7a depois da entrega."
			: discarded
				? "Estoque cheio. Carga descartada e tarefa atualizada."
				: "Tarefa atualizada.";
	} else if (action.type === "build") {
		const { x, y, building } = action;
		const error = placement(p, action);
		if (error) return reject(error);
		if (!Object.hasOwn(costs, building)) return reject("Tipo de construção inválido.");
		const { count, limit } = buildingQuota(p, building);
		if (count >= limit) return reject(`Limite de construções atingido (${count}/${limit}).`);
		if (!pay(p, costs[building]))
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
		if (b.upgradeEndsAt !== undefined) return reject("Aguarde a melhoria em andamento.");
		if (b.type === "cabana" && p.creatures.some((c) => sameSite(c.position, b)))
			return reject("Aguarde as criaturas acordarem.");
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
			if (p.level < b.level + 1)
				return reject(`Evolua a colônia para o nível ${b.level + 1} primeiro.`);
			if (!pay(p, cost)) return reject("Recursos insuficientes.");
			b.upgradeEndsAt = now + upgradeDuration(b.type, b.level) * 1000;
			message = "Melhoria iniciada.";
		} else {
			if (b.type === "posto" && p.adventure.run) return reject("Retorne da exploração primeiro.");
			const reason = removalReason(p, b);
			if (reason) return reject(reason);
			p.buildings.splice(p.buildings.indexOf(b), 1);
		}
	} else if (action.type === "fuse" || action.type === "breed") {
		const a = p.creatures.find((c) => c.id === action.first);
		const b = p.creatures.find((c) => c.id === action.second);
		if (!a || !b || a.id === b.id)
			return reject("Selecione duas criaturas diferentes.");
		if (
			action.type === "breed" &&
			p.creatures.length + p.eggs.length + p.nests.length >= housing(p.buildings)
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
			if (!pay(p, eggPrice(a.species, b.species)))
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
				delete c.destination;
				delete c.trail;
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
			if (a.cargo || b.cargo)
				return reject("Aguarde a entrega das cargas antes de fundir.");
			if (!pay(p, rules.fusionCost))
				return reject("Recursos insuficientes para fundir.");

			const species = fusionSpecies(a.species, b.species, roll);
			const { genes, mutations } = inherit(a, b, roll);
			const { affinities, affinityMutation } = drawAffinities(
				SPECIES[species].rarity, roll, [a, b], rules.fusionInheritance,
			);
			rememberMilestones(p);
			p.creatures = p.creatures.filter((c) => c !== a && c !== b);
			p.creatures.push({
				...individual(species, p.creatures.length, undefined, genes, affinities, drawIVs(roll, [a, b])),
				origin: {
					method: "fuse",
					parents: [a.id, b.id],
					parentSpecies: [a.species, b.species],
					version: rules.version,
					mutations,
					affinityMutation,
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
	} else return reject("Ação desconhecida.");
	redirectFullWorkers(p);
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
export const cycleMs = motionMs * stepsPerCycle;
const maxOfflineCycles = 60;
export function settle(p: Player, from: number, now: number) {
	advanceAdventure(p, now);
	const quantum = motionMs / precision(p);
	const elapsed = Math.floor((now - from) / quantum);
	if (elapsed < 0) return from;
	const end = from + elapsed * quantum;
	const skipped = Math.max(0, end - from - maxOfflineCycles * cycleMs);
	let cursor = from + skipped;
	p.workPhase =
		Math.round(((p.workPhase ?? 0) + skipped / motionMs) * substeps) / substeps;
	// Apply each completed upgrade only after simulating work at the old level.
	const deadlines = new Set<number>();
	for (const egg of p.eggs)
		if (egg.readyAt !== null && egg.readyAt <= now) deadlines.add(egg.readyAt);
	for (const b of p.buildings)
		if (b.upgradeEndsAt !== undefined && b.upgradeEndsAt <= now)
			deadlines.add(b.upgradeEndsAt);
	for (const time of [...deadlines].sort((a, b) => a - b)) {
		const steps = (Math.floor((time - cursor) / quantum) * quantum) / motionMs;
		if (steps > 0) {
			advance(p, steps, cursor);
			cursor += steps * motionMs;
		}
		for (const b of p.buildings) {
			if (b.upgradeEndsAt !== time) continue;
			delete b.upgradeEndsAt;
			if (b.type === "centro") b.level = ++p.level;
			else {
				b.level++;
				p.xp += xp.upgrade;
			}
		}
		hatch(p, time);
	}
	if (end > cursor) advance(p, (end - cursor) / motionMs, cursor);
	finishNests(p, now);
	return end;
}
