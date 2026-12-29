// Valores provisórios. Preserve os IDs das metas já publicadas.
export const refining = {
	cost: { pedra: 15, agua: 10, polen: 8 },
	base: 1,
	efficient: 2,
	level: 3,
};
export const xp = { level: 100, build: 10, collect: 2, upgrade: 5 };
export const unlocks = [
	{ level: 2, title: "Pesquisa e evolução" },
	{ level: refining.level, title: "Refino eficiente" },
];
export const goals = [
	{ id: "shelter", title: "Construa uma casa", building: "casa", xp: 40 },
	{
		id: "lab",
		title: "Construa o laboratório",
		building: "laboratorio",
		xp: 40,
	},
	{
		id: "storage",
		title: "Construa um depósito",
		building: "deposito",
		xp: 25,
	},
];

export const weeklyMission = {
	title: "Patrulha da semana",
	days: 3,
	encounters: 2,
	seals: 1,
	xp: 75,
};

export const missions = [
	{ id: "birth", title: "Choque um ovo", method: "breed", xp: 55 },
	{ id: "fusion", title: "Faça uma fusão", method: "fuse", xp: 35 },
	{ id: "evolution", title: "Evolua um trabalhador", method: "evolve", xp: 40 },
];
// Alternância por dia UTC. O preço exibido vale até a virada do dia.
export const fairs = [
	{ title: "Feira de madeira", cost: { madeira: 20 }, xp: 10 },
	{ title: "Feira de pedra", cost: { pedra: 15 }, xp: 10 },
];
export const research = {
	logistics: {
		title: "Logística",
		description: "+1 unidade por viagem e acesso à evolução",
		level: 2,
		lab: 1,
		cost: { madeira: 10, polen: 10, agua: 10 },
		xp: 15,
	},
	engineering: {
		title: "Engenharia",
		description: "+50 de capacidade por nível de depósito",
		level: 3,
		lab: 2,
		cost: { madeira: 50, pedra: 40, agua: 25 },
		xp: 30,
	},
};
export const evolutionRoles: import("../creatures.js").Role[] = [
	"carregador",
	"trabalhador",
	"reprodutor",
];
export const evolution = [
	{ level: 2, lab: 1, cost: { agua: 15, polen: 12, cristal: 1 }, xp: 20 },
	{ level: 3, lab: 2, cost: { agua: 30, polen: 24, cristal: 2 }, xp: 35 },
];
export const bonuses = {
	logistics: 1,
	evolution: 2,
	collectionStepsPerLevel: 2,
	engineering: 50,
};
