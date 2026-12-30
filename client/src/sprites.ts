import type { Rarity } from "../../shared/src/protocol.js";
import type { Species } from "../../server/src/catalog.js";
import type { Creature, Role } from "../../server/src/creatures.js";

// Logical map pixels, relative to the top vertex of the projected tile.
export const mapArt = {
	tile: { width: 65, height: 33, centerY: 16 },
	building: { centerSize: 66, size: 54, bottom: 27 },
	source: { size: 42, bottom: 25 },
	creature: { size: 32, centerY: 7, hitRadius: 17, sleepPivotY: 22 },
	walk: { size: 40, warriorSize: 32, durationMs: 960, frames: [0, 1, 2, 1] },
} as const;

export const activities = {
	nesting: "No ninho",
	mining: "Minerando",
	depleted: "Aguardando regeneração",
	idle: "Livre",
	walking: "A caminho",
	carrying: "Transportando",
	gathering: "Coletando",
	loading: "Carregando no depósito",
	waiting: "Aguardando material ou espaço",
	unloading: "Descarregando",
	blocked: "Sem caminho",
	resting: "Dormindo",
	full: "Estoque cheio",
} satisfies Record<Creature["activity"], string>;

// Rows run left to right. Pixel coordinates refer to the source sheets.
const skinIds = [
	"lenhador",
	"seda",
	"vespa",
	"mineiro",
	"lunar",
	"rubra",
	"ametista",
	"cargol",
	"bronzim",
	"brotim",
	"folina",
	"trevol",
	"azurim",
	"zafiro",
	"marol",
	"violeta",
	"noctis",
	"nebul",
	"solario",
	"aurora",
	"aureol",
	"bjorn",
	"folhacero",
] as const;
export const sheets = {
	walking: {
		columns: 3,
		width: 160,
		height: 160,
		ids: skinIds.flatMap((id) => [0, 1, 2].map((n) => `${id}-${n}`)),
	},
	creatures: {
		columns: 3,
		width: 192,
		height: 192,
		ids: skinIds,
	},
	colony: {
		columns: 4,
		width: 192,
		height: 192,
		ids: [
			"centro",
			"casa",
			"deposito",
			"laboratorio",
			"torre",
			"ninho",
			"incubadora",
			"madeira",
			"pedra",
			"agua",
			"polen",
			"cristal",
			"cabana",
		],
	},
	icons: {
		columns: 4,
		width: 192,
		height: 192,
		ids: [
			"madeira",
			"pedra",
			"agua",
			"polen",
			"cristal",
			"selos",
			"xp",
			"energia",
			"trabalhador",
			"reprodutor",
			"guerreiro",
			"trofeu",
		],
	},
	eggs: {
		columns: 3,
		width: 192,
		height: 192,
		ids: ["Comum", "Incomum", "Rara", "Épica", "Lendária", "eclodido"],
	},
	terrain: {
		columns: 4,
		width: 256,
		height: 128,
		ids: ["grass", "flowers", "water", "rock"],
	},
} as const;

type Skin = (typeof sheets.creatures.ids)[number];
type Appearance = {
	role: Role;
	rarity: Rarity;
	skins: readonly [Skin, ...Skin[]];
};

// First skin is the default. Variants inherit the same species, role and rarity.
export const appearances: Record<Species, Appearance> = {
	cargol: { role: "carregador", rarity: "Comum", skins: ["cargol"] },
	bronzim: { role: "guerreiro", rarity: "Comum", skins: ["bronzim"] },
	brotim: { role: "trabalhador", rarity: "Incomum", skins: ["brotim"] },
	folina: { role: "reprodutor", rarity: "Incomum", skins: ["folina"] },
	trevol: { role: "carregador", rarity: "Incomum", skins: ["trevol"] },
	azurim: { role: "trabalhador", rarity: "Rara", skins: ["azurim"] },
	zafiro: { role: "guerreiro", rarity: "Rara", skins: ["zafiro"] },
	folhacero: { role: "guerreiro", rarity: "Rara", skins: ["folhacero"] },
	marol: { role: "carregador", rarity: "Rara", skins: ["marol"] },
	bjorn: { role: "carregador", rarity: "Rara", skins: ["bjorn"] },
	violeta: { role: "reprodutor", rarity: "Épica", skins: ["violeta"] },
	noctis: { role: "guerreiro", rarity: "Épica", skins: ["noctis"] },
	nebul: { role: "carregador", rarity: "Épica", skins: ["nebul"] },
	solario: { role: "trabalhador", rarity: "Lendária", skins: ["solario"] },
	aurora: { role: "reprodutor", rarity: "Lendária", skins: ["aurora"] },
	aureol: { role: "carregador", rarity: "Lendária", skins: ["aureol"] },
	lumifox: { role: "trabalhador", rarity: "Comum", skins: ["mineiro"] },
	mossling: { role: "trabalhador", rarity: "Comum", skins: ["lenhador"] },
	aquafin: { role: "reprodutor", rarity: "Comum", skins: ["seda"] },
	crystowl: { role: "reprodutor", rarity: "Rara", skins: ["lunar"] },
	embercub: { role: "guerreiro", rarity: "Incomum", skins: ["rubra"] },
	amethyst: { role: "trabalhador", rarity: "Épica", skins: ["ametista"] },
	starwhisp: { role: "guerreiro", rarity: "Lendária", skins: ["vespa"] },
};

export function creatureSkin(species: Species, variant?: string) {
	const { skins } = appearances[species];
	return skins.find((id) => id === variant) ?? skins[0];
}

function indexFrames({ ids, columns, width, height }: (typeof sheets)[keyof typeof sheets]) {
	return new Map<string, Readonly<{ x: number; y: number; width: number; height: number }>>(
		ids.map((id, index) => [id, Object.freeze({
			x: (index % columns) * width,
			y: Math.floor(index / columns) * height,
			width,
			height,
		})]),
	);
}
const frames = Object.fromEntries(
	Object.entries(sheets).map(([name, sheet]) => [name, indexFrames(sheet)]),
);
export function spriteFrame(sheet: keyof typeof sheets, id: string) {
	return frames[sheet].get(id);
}
