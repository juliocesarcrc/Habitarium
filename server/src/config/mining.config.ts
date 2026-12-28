// Cada ciclo de produção dura 10 segundos. Use inteiros positivos.
// A posição preferida só recupera minas ausentes em salvamentos antigos.
export const mining = {
	position: { x: 9, y: 9 },
	capacity: 5,
	extractionCycles: 3,
	load: 1,
	regenerationCycles: 12,
	regenerationAmount: 1,
};
for (const value of [
	mining.capacity,
	mining.extractionCycles,
	mining.load,
	mining.regenerationCycles,
	mining.regenerationAmount,
]) {
	if (!Number.isSafeInteger(value) || value < 1)
		throw Error("Configuração inválida de mineração");
}
