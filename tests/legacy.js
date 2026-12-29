import { newPlayer } from "../dist/server/src/game.js";
import { createMine, terrainFor } from "../dist/server/src/world.js";
// Fixed travel distances for tests of cycle costs on pre-randomization saves.
export function legacyPlayer(id, name) {
	const p = newPlayer(id, name, (n) => n - 1);
	delete p.sites;
	p.mine = createMine(p.buildings, terrainFor(p));
	return p;
}
