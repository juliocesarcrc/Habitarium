import type { Species } from "../catalog.js";

export const maxRounds = 10;
export const skills = {
	strike: "Investida · +4 de dano nos turnos pares",
	shell: "Carapaça · recebe 3 de dano a menos",
	mend: "Cura · recupera 4 de vida após atacar",
};
export type Fighter = {
	hp: number;
	attack: number;
	armor: number;
	skill: keyof typeof skills;
};
export const fighters: Record<Species, Fighter> = {
	cargol: { hp: 28, attack: 7, armor: 1, skill: "shell" },
	bronzim: { hp: 28, attack: 7, armor: 1, skill: "strike" },
	brotim: { hp: 30, attack: 8, armor: 1, skill: "shell" },
	folina: { hp: 30, attack: 8, armor: 1, skill: "mend" },
	trevol: { hp: 30, attack: 8, armor: 1, skill: "shell" },
	azurim: { hp: 32, attack: 9, armor: 2, skill: "shell" },
	zafiro: { hp: 32, attack: 9, armor: 2, skill: "strike" },
	folhacero: { hp: 32, attack: 9, armor: 2, skill: "strike" },
	marol: { hp: 32, attack: 9, armor: 2, skill: "shell" },
	bjorn: { hp: 32, attack: 9, armor: 2, skill: "shell" },
	violeta: { hp: 34, attack: 10, armor: 2, skill: "mend" },
	noctis: { hp: 34, attack: 10, armor: 2, skill: "strike" },
	nebul: { hp: 34, attack: 10, armor: 2, skill: "shell" },
	solario: { hp: 36, attack: 11, armor: 3, skill: "shell" },
	aurora: { hp: 36, attack: 11, armor: 3, skill: "mend" },
	aureol: { hp: 36, attack: 11, armor: 3, skill: "shell" },
	lumifox: { hp: 28, attack: 9, armor: 1, skill: "strike" },
	mossling: { hp: 38, attack: 6, armor: 2, skill: "shell" },
	aquafin: { hp: 30, attack: 7, armor: 1, skill: "mend" },
	embercub: { hp: 32, attack: 11, armor: 1, skill: "strike" },
	crystowl: { hp: 36, attack: 10, armor: 3, skill: "mend" },
	amethyst: { hp: 38, attack: 10, armor: 3, skill: "shell" },
	starwhisp: { hp: 40, attack: 12, armor: 3, skill: "strike" },
};

export type Encounter = {
	id: string;
	title: string;
	enemy: string;
	hp: number;
	attack: number;
	armor: number;
	xp: number;
	loot: string;
	requires?: string;
	defense?: boolean;
};
export const encounters: Encounter[] = [
	{
		id: "grove",
		title: "Bosque de névoa",
		enemy: "Besouro de casca",
		hp: 64,
		attack: 12,
		armor: 1,
		xp: 15,
		loot: "Resina lunar",
	},
	{
		id: "marsh",
		title: "Pântano azul",
		enemy: "Sapo de turfa",
		hp: 108,
		attack: 15,
		armor: 2,
		xp: 30,
		loot: "Sal azul",
		requires: "grove",
	},
	{
		id: "ridge",
		title: "Serra de vidro",
		enemy: "Guardião de quartzo",
		hp: 122,
		attack: 16,
		armor: 2,
		xp: 45,
		loot: "Prisma solar",
		requires: "marsh",
	},
	{
		id: "siege",
		title: "Defesa da colônia",
		enemy: "Enxame invasor",
		hp: 116,
		attack: 17,
		armor: 2,
		xp: 30,
		loot: "Âmbar real",
		defense: true,
	},
];
