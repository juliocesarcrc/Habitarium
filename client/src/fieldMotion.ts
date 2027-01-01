// Interpolação restrita ao caminho confirmado pelo servidor, sem atalhos em curvas.
export function fieldPose(
	unit: { pos: number; trail?: number[] },
	from: number | undefined,
	size: number,
	progress: number,
) {
	const point = (n: number) => [n % size, Math.floor(n / size)];
	const end = point(unit.pos);
	const still = { x: end[0], y: end[1], walking: false, right: false };
	if (from === undefined || from === unit.pos || progress >= 1) return still;
	const trail = unit.trail ?? [from, unit.pos];
	if (trail.length < 2 || trail[0] !== from || trail.at(-1) !== unit.pos)
		return still;
	const phase = Math.max(0, progress) * (trail.length - 1);
	const index = Math.floor(phase),
		t = phase - index;
	const [a, b] = point(trail[index]),
		[x, y] = point(trail[index + 1]);
	if (Math.abs(x - a) + Math.abs(y - b) > 2) return still;
	return {
		x: a + (x - a) * t,
		y: b + (y - b) * t,
		walking: true,
		right: x - y > a - b,
	};
}
