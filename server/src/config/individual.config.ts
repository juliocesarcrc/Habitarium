// Por atributo. Se não houver herança, sorteia um novo bônus entre 1 e max
// com a chance indicada. Nos demais casos, o bônus é zero.
export const inheritancePercent = 75;
export const individualBonuses = {
	hp: { chance: 70, max: 4 },
	attack: { chance: 45, max: 2 },
	armor: { chance: 25, max: 1 },
	speed: { chance: 10, max: 4 },
	energy: { chance: 50, max: 1 },
};

function percent(value: number) {
	return Number.isInteger(value) && value >= 0 && value <= 100;
}

if (!percent(inheritancePercent) || Object.values(individualBonuses).some(
	({ chance, max }) => !percent(chance) || !Number.isSafeInteger(max) || max < 1 || max > 100,
)) throw Error("Configuração inválida de bônus individuais.");
