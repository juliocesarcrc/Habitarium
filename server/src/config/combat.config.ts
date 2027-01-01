
export const maxRounds = 10;
export const skills = {
	strike: "Investida · +4 de dano nos turnos pares",
	shell: "Carapaça · recebe 3 de dano a menos",
	mend: "Cura · recupera 4 de vida após atacar",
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
