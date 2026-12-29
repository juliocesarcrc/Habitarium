// Valores de selos também são conferidos pela migração 005.
export const expansion = {
	terrainPercentPerEdge: 65,
	continuePercent: 75,
	sourcePercent: 30,
	guaranteeEvery: 3,
};

for (const percent of [
	expansion.terrainPercentPerEdge,
	expansion.continuePercent,
	expansion.sourcePercent,
]) {
	if (!Number.isInteger(percent) || percent < 0 || percent > 100)
		throw Error("Probabilidade de expansão inválida.");
}
if (
	!Number.isSafeInteger(expansion.guaranteeEvery) ||
	expansion.guaranteeEvery < 1
)
	throw Error("Intervalo de expansão inválido.");

export function expansionOffer(completed: number) {
	const step = completed + 1;
	return {
		step,
		seals: 5 + completed,
		crystals: 100 + 10 * completed,
		interval: expansion.guaranteeEvery,
		guaranteed: step % expansion.guaranteeEvery === 0,
	};
}
