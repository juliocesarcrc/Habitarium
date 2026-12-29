import type { Roll } from "./breeding.js";
import { expansion, expansionOffer } from "./config/expansion.config.js";
import type { Player } from "./game.js";
import { navigation, neighbors } from "./navigation.js";
import { sources, terrainFor, type Patch, type Site } from "./world.js";

export function expand(
	p: Player,
	action: { step: number; confirmed: boolean },
	roll: Roll,
) {
	const offer = expansionOffer(p.expansions.length);
	if (action.confirmed !== true || action.step !== offer.step)
		return {
			ok: false,
			message: "Confira a expansão atual e confirme novamente.",
		};
	if (p.exchange.seals < offer.seals || p.resources.cristal < offer.crystals)
		return { ok: false, message: "Selos ou cristais insuficientes." };

	const terrain = terrainFor(p);
	const n = terrain.length;
	const patch: Patch = [];
	const border = [{ x: n, y: n }];
	// Only the two lower edges grow. Keep the shared corner free of obstacles.
	for (const row of [true, false]) {
		const point = (i: number, depth: number) =>
			row ? { x: i, y: depth } : { x: depth, y: i };
		const edge = Array.from({ length: n }, (_, i) => point(i, n));
		border.push(...edge);
		if (roll(100) >= expansion.terrainPercentPerEdge) continue;
		const adjacent = edge.flatMap((_, i) => {
			const { x, y } = point(i, n - 1);
			const tile = terrain[y][x];
			return tile === "grass" ? [] : [{ i, tile }];
		});
		const previous =
			adjacent.length > 0 && roll(100) < expansion.continuePercent
				? adjacent[roll(adjacent.length)]
				: undefined;
		const tile = previous?.tile ?? (roll(2) ? "water" : "rock");
		const length = 2 + roll(4);
		const start = previous
			? Math.min(n - length, Math.max(0, previous.i - roll(length)))
			: roll(n - length + 1);
		for (const pos of edge.slice(start, start + length))
			patch.push({ ...pos, tile });
	}

	const center = p.buildings.find((b) => b.type === "centro");
	if (!center) return { ok: false, message: "Centro da colônia indisponível." };
	const accessible = () => {
		const nav = navigation({ ...p, expansions: [...p.expansions, patch] });
		const home = nav.route(neighbors(center));
		return border.filter((pos) => home(pos, 0));
	};
	let free = accessible();
	if (!free.length) {
		patch.length = 0;
		free = accessible();
	}
	if (!free.length)
		return {
			ok: false,
			message:
				"Abra um caminho do centro até a borda inferior antes de expandir.",
		};

	let site: Site | undefined;
	if (offer.guaranteed || roll(100) < expansion.sourcePercent) {
		const types: Site["resource"][] = ["madeira", "pedra", "agua", "polen"];
		if (p.mine) types.push("cristal");
		site = { ...free[roll(free.length)], resource: types[roll(types.length)] };
	}
	p.exchange.seals -= offer.seals;
	p.resources.cristal -= offer.crystals;
	p.expansions.push(patch);
	if (site) p.sites = [...(p.sites ?? sources), site];
	return {
		ok: true,
		message:
			`Mapa ampliado para ${n + 1} × ${n + 1}.` +
			(site ? ` Novo ponto de coleta em (${site.x}, ${site.y}).` : ""),
	};
}
