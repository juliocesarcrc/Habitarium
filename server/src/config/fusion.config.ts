import type { Species } from "../catalog.js";
import type { Cost } from "./reproduction.config.js";

type FusionConfig = {
	cost: Cost;
	requiredBuilding: "laboratorio" | "casa" | "torre" | "deposito" | null;
	xp: number;
	recipes: Partial<
		Record<`${Species}+${Species}`, Partial<Record<Species, number>>>
	>;
};

// Salve e reinicie com npm start. Custo, construção exigida e XP valem para todos os pares.
export const fusion: FusionConfig = {
	cost: { cristal: 2, polen: 15 },
	requiredBuilding: "laboratorio",
	xp: 25,
	// Uma linha por par. A ordem dos pais é livre. Use os IDs de catalog.ts.
	// Os resultados devem somar 100%. Use ponto e até duas casas decimais.
	// Exemplo de uma nova receita: "brotim+folina": { trevol: 80, marol: 20 },
	recipes: {
		"aquafin+lumifox": { cargol: 100 },
		"cargol+lumifox": { bronzim: 100 },
		"lumifox+mossling": { mossling: 64.8, embercub: 35, starwhisp: 0.2 },
		"aquafin+mossling": { mossling: 91.8, crystowl: 8, starwhisp: 0.2 },
		"aquafin+embercub": { aquafin: 91, crystowl: 8, starwhisp: 1 },
	},
};
