import type { Species } from "../catalog.js";
import type { fixedRoles } from "./reproduction.config.js";
import type { skills } from "./combat.config.js";
import type { Breeder } from "../../../shared/src/pair.js";

type Specialties = {
	trabalhador: {
		worker: { gather: number; mining: number; saveEvery: number };
	};
	carregador: object;
	guerreiro: { warrior: { critical: number; dodge: number } };
	reprodutor: { breeder: Breeder };
};
type Base = {
	speed: number;
	load: number;
	hp: number;
	attack: number;
	armor: number;
	skill: keyof typeof skills;
};
type Profile = Base &
	Partial<
		Specialties["trabalhador"] &
			Specialties["guerreiro"] &
			Specialties["reprodutor"]
	>;

// Vida (hp) em todas as classes. Velocidade em casas/s e carga por viagem.
// gather reduz o tempo em %, mining soma cristais, saveEvery poupa 1 energia a cada N gastos (0 desliga).
// critical e dodge em %. Fertilidade poupa unidades de pólen, generation reduz tempo em %,
// mutation e inheritance somam pontos percentuais, rarity aumenta pesos não comuns em %.
export const speciesStats: Record<Species, Profile> = {
	Cargol: { speed: 2, load: 12, hp: 28, attack: 7, armor: 1, skill: "shell" },
	Bronzim: {
		speed: 2,
		load: 6,
		hp: 28,
		attack: 7,
		armor: 1,
		skill: "strike",
		warrior: { critical: 8, dodge: 3 },
	},
	Brotim: {
		speed: 2,
		load: 6,
		hp: 30,
		attack: 8,
		armor: 1,
		skill: "shell",
		worker: { gather: 10, mining: 0, saveEvery: 0 },
	},
	Folina: {
		speed: 2,
		load: 6,
		hp: 30,
		attack: 8,
		armor: 1,
		skill: "mend",
		breeder: {
			pollen: 2,
			generation: 5,
			mutation: 0,
			inheritance: 0,
			rarity: 0,
		},
	},
	Trevol: { speed: 2, load: 14, hp: 30, attack: 8, armor: 1, skill: "shell" },
	Azurim: {
		speed: 2,
		load: 7,
		hp: 32,
		attack: 9,
		armor: 2,
		skill: "shell",
		worker: { gather: 0, mining: 1, saveEvery: 5 },
	},
	Zafiro: {
		speed: 2,
		load: 6,
		hp: 32,
		attack: 9,
		armor: 2,
		skill: "strike",
		warrior: { critical: 10, dodge: 10 },
	},
	Bruce: {
		speed: 2,
		load: 6,
		hp: 33,
		attack: 8,
		armor: 2,
		skill: "shell",
		warrior: { critical: 4, dodge: 12 },
	},
	Folhacero: {
		speed: 2,
		load: 6,
		hp: 32,
		attack: 9,
		armor: 2,
		skill: "strike",
		warrior: { critical: 18, dodge: 3 },
	},
	Marol: { speed: 3, load: 13, hp: 32, attack: 9, armor: 2, skill: "shell" },
	Bjorn: { speed: 2, load: 16, hp: 32, attack: 9, armor: 2, skill: "shell" },
	Violeta: {
		speed: 2,
		load: 6,
		hp: 34,
		attack: 10,
		armor: 2,
		skill: "mend",
		breeder: {
			pollen: 2,
			generation: 8,
			mutation: 2,
			inheritance: 5,
			rarity: 5,
		},
	},
	Noctis: {
		speed: 2,
		load: 6,
		hp: 34,
		attack: 10,
		armor: 2,
		skill: "strike",
		warrior: { critical: 15, dodge: 12 },
	},
	Nebul: { speed: 3, load: 17, hp: 34, attack: 10, armor: 2, skill: "shell" },
	Solario: {
		speed: 3,
		load: 6,
		hp: 36,
		attack: 11,
		armor: 3,
		skill: "shell",
		worker: { gather: 15, mining: 1, saveEvery: 4 },
	},
	Aurora: {
		speed: 2,
		load: 6,
		hp: 36,
		attack: 11,
		armor: 3,
		skill: "mend",
		breeder: {
			pollen: 3,
			generation: 12,
			mutation: 1,
			inheritance: 10,
			rarity: 10,
		},
	},
	Aureol: { speed: 3, load: 18, hp: 36, attack: 11, armor: 3, skill: "shell" },
	Lumifox: {
		speed: 2,
		load: 6,
		hp: 28,
		attack: 9,
		armor: 1,
		skill: "strike",
		worker: { gather: 0, mining: 0, saveEvery: 0 },
	},
	Musguito: {
		speed: 1,
		load: 8,
		hp: 38,
		attack: 6,
		armor: 2,
		skill: "shell",
		worker: { gather: 0, mining: 0, saveEvery: 0 },
	},
	Aquafin: {
		speed: 2,
		load: 5,
		hp: 30,
		attack: 7,
		armor: 1,
		skill: "mend",
		breeder: {
			pollen: 1,
			generation: 0,
			mutation: 0,
			inheritance: 0,
			rarity: 0,
		},
	},
	Brasecub: {
		speed: 2,
		load: 7,
		hp: 32,
		attack: 11,
		armor: 1,
		skill: "strike",
		warrior: { critical: 12, dodge: 4 },
	},
	Cristalume: {
		speed: 2,
		load: 8,
		hp: 36,
		attack: 10,
		armor: 3,
		skill: "mend",
		breeder: {
			pollen: 1,
			generation: 0,
			mutation: 1,
			inheritance: 8,
			rarity: 0,
		},
	},
	Ametilo: {
		speed: 2,
		load: 9,
		hp: 38,
		attack: 10,
		armor: 3,
		skill: "shell",
		worker: { gather: 5, mining: 2, saveEvery: 0 },
	},
	Estelisco: {
		speed: 3,
		load: 10,
		hp: 40,
		attack: 12,
		armor: 3,
		skill: "strike",
		warrior: { critical: 20, dodge: 15 },
	},
} satisfies { [K in Species]: Base & Specialties[(typeof fixedRoles)[K]] };

for (const [id, s] of Object.entries(speciesStats)) {
	const values = [
		s.speed,
		s.load,
		s.hp,
		s.attack,
		s.armor,
		...Object.values(s.worker ?? {}),
		...Object.values(s.warrior ?? {}),
		...Object.values(s.breeder ?? {}),
	];
	if (
		values.some((v) => !Number.isSafeInteger(v) || v < 0 || v > 100) ||
		!s.hp ||
		!s.speed ||
		!s.load ||
		s.worker?.saveEvery === 1 ||
		s.worker?.gather === 100 ||
		s.breeder?.generation === 100
	)
		throw Error(`Perfil de espécie inválido: ${id}`);
}
