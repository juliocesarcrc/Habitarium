// Valores provisórios. Preserve os IDs das metas já publicadas.
export const refining = {
	cost: { pedra: 15, agua: 10, polen: 8 },
	base: 1,
	efficient: 2,
	level: 3,
};
export const xp = { level: 100, build: 10, upgrade: 5 };
// Percentual da capacidade do Centro com todos os depósitos permitidos no nível máximo disponível e Engenharia, se pesquisada.
export const colonyCostPercent = {
	madeira: 80, pedra: 80, agua: 80, polen: 80, cristal: 30,
} satisfies Record<import("../creatures.js").Resource, number>;
if (Object.values(colonyCostPercent).some((v) => !Number.isSafeInteger(v) || v <= 0 || v > 100))
	throw Error("Percentual inválido de evolução da colônia.");

// Quantidade no N1 e acréscimo para cada nível seguinte do Centro.
export const buildingLimits = {
	casa: { initial: 2, perLevel: 2 },
	deposito: { initial: 1, perLevel: 1 },
	laboratorio: { initial: 1, perLevel: 1 },
	torre: { initial: 1, perLevel: 1 },
	posto: { initial: 1, perLevel: 0 },
	ninho: { initial: 2, perLevel: 1 },
	incubadora: { initial: 2, perLevel: 1 },
	cabana: { initial: 2, perLevel: 2 },
} satisfies Record<keyof typeof import("../economy.js").costs, { initial: number; perLevel: number }>;

// Segundos para N2. Multiplique pelo nível atual para os próximos níveis.
//Tempo para evoluir estruturas
export const upgradeSeconds = {
	posto: 60,
	centro: 120, casa: 30, deposito: 60, laboratorio: 90, torre: 60, ninho: 45,
};
for (const { initial, perLevel } of Object.values(buildingLimits))
	if (!Number.isSafeInteger(initial) || initial < 1 || !Number.isSafeInteger(perLevel) || perLevel < 0)
		throw Error("Limite de construção inválido.");
for (const seconds of Object.values(upgradeSeconds))
	if (!Number.isSafeInteger(seconds) || seconds < 1)
		throw Error("Tempo de melhoria inválido.");

export const unlocks = [
	{ level: 2, title: "Estruturas N2 e evolução de criaturas com Logística" },
	{ level: 3, title: "Estruturas e criaturas N3" },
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

export const dailyMission = {
	title: "Refino diário",
	crystals: 30,
	seals: 1,
};

export const weeklyMission = {
	title: "Patrulha da semana",
	days: 3,
	encounters: 2,
	seals: 5,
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
		description: "+1 unidade por viagem. Libera evolução de criaturas",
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
	"guerreiro",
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
