type Point = { x: number; y: number };
type Cell = Point & { depth: number; edges: number[] };
type Context = CanvasRenderingContext2D;
type Project = (x: number, y: number) => Point;
const sides = [
	[0, -1],
	[1, 0],
	[0, 1],
	[-1, 0],
];

// Trace only exposed edges. Keep the filled tile on the right at diagonal contacts.
function outline(cells: Cell[], iso: Project) {
	const edges = new Map<string, number>();
	const key = (x: number, y: number, d: number) => [x, y, d].join(",");
	const corners = [
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1],
	];
	for (const cell of cells)
		for (const d of cell.edges) {
			const [dx, dy] = corners[d];
			edges.set(key(cell.x + dx, cell.y + dy, d), d);
		}
	const path = new Path2D();
	while (edges.size) {
		const start = edges.keys().next().value;
		if (!start) break;
		let [x, y, d] = start.split(",").map(Number);
		const points: Point[] = [];
		while (edges.delete(key(x, y, d))) {
			points.push(iso(x, y));
			const [dx, dy] = sides[(d + 1) % 4];
			x += dx;
			y += dy;
			d =
				[(d + 1) % 4, d, (d + 3) % 4].find((dir) =>
					edges.has(key(x, y, dir)),
				) ?? -1;
		}
		const last = points[points.length - 1];
		path.moveTo((last.x + points[0].x) / 2, (last.y + points[0].y) / 2);
		points.forEach((p, i) => {
			const q = points[(i + 1) % points.length];
			path.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
		});
		path.closePath();
	}
	return path;
}
function oval(
	ctx: Context,
	x: number,
	y: number,
	w: number,
	h: number,
	color: string,
) {
	ctx.beginPath();
	ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
	ctx.fillStyle = color;
	ctx.fill();
}
function lake(ctx: Context, cells: Cell[], iso: Project, path: Path2D) {
	const top = iso(cells[0].x, cells[0].y).y;
	const water = ctx.createLinearGradient(
		0,
		top,
		0,
		top + cells[cells.length - 1].depth * 16 - cells[0].depth * 16 + 32,
	);
	water.addColorStop(0, "#268ba4");
	water.addColorStop(0.48, "#25afce");
	water.addColorStop(1, "#72e5ce");
	ctx.fillStyle = water;
	ctx.fill(path);
	ctx.save();
	ctx.clip(path);
	for (const [width, color] of [
		[27, "#67eed645"],
		[15, "#84eed8a6"],
		[7, "#cfffe9"],
		[4, "#ae844a"],
	] as const) {
		ctx.strokeStyle = color;
		ctx.lineWidth = width;
		ctx.stroke(path);
	}
	for (const { x, y, edges } of cells) {
		const p = iso(x, y);
		ctx.save();
		ctx.translate(p.x, p.y + 16);
		ctx.strokeStyle = "#d4ffffbf";
		ctx.lineWidth = 1.4;
		ctx.lineCap = "round";
		ctx.beginPath();
		ctx.moveTo(-13, 0);
		ctx.quadraticCurveTo(-8, 2, -3, 0);
		ctx.moveTo(1, 3);
		ctx.lineTo(5, 3);
		ctx.stroke();
		if ((x + 2 * y) % 5 === 0 && edges.length) {
			oval(ctx, 6, -3, 8, 4, "#197768");
			oval(ctx, 6, -4, 8, 3.5, "#8ac845");
			oval(ctx, -3, 3, 5, 2.5, "#aed950");
			for (const dx of [-3, 0, 3])
				oval(ctx, 6 + dx, -7, 2, dx ? 2 : 3, "#fff3ef");
			oval(ctx, 6, -6, 2, 1.5, "#f79aa7");
		} else if ((x + y) % 3 === 0) {
			oval(ctx, 11, -4, 3, 0.8, "white");
			oval(ctx, 11, -4, 0.8, 3, "white");
		}
		ctx.restore();
	}
	ctx.restore();
	for (const { x, y, edges } of cells) {
		if (!edges.includes(2) || (x + y) % 2) continue;
		const p = iso(x, y);
		for (const offset of [-4, 0, 4]) {
			ctx.fillStyle = "#50802d";
			ctx.fillRect(p.x - 15 + offset, p.y + 10 + offset, 1.6, 14);
			oval(ctx, p.x - 14 + offset, p.y + 10 + offset, 1.7, 4, "#995632");
		}
	}
}
function peak(ctx: Context, x: number, y: number, w: number, h: number) {
	ctx.save();
	ctx.translate(x, y);
	ctx.scale(w / 32, h / 50);
	function face(color: string, ...coords: number[]) {
		ctx.beginPath();
		ctx.moveTo(coords[0], coords[1]);
		for (let i = 2; i < coords.length; i += 2)
			ctx.lineTo(coords[i], coords[i + 1]);
		ctx.closePath();
		ctx.fillStyle = color;
		ctx.fill();
	}
	face(
		"#494454",
		-32,
		0,
		-21,
		-18,
		-15,
		-23,
		-4,
		-49,
		0,
		-51,
		6,
		-48,
		20,
		-20,
		24,
		-17,
		33,
		0,
		10,
		10,
		-12,
		8,
	);
	face(
		"#d4b792",
		-30,
		-1,
		-20,
		-17,
		-14,
		-22,
		-2,
		-48,
		3,
		-44,
		0,
		-26,
		-7,
		-11,
		-8,
		6,
	);
	face("#a59489", -8, 6, 0, -26, 2, -47, 12, -19, 10, 8);
	face("#6d6879", 2, -47, 18, -19, 23, -15, 30, 0, 10, 8, 12, -19);
	face("#857978", -23, 1, -10, -23, -13, -9, -9, -6, -12, 4);
	face("#544e61", 17, 4, 16, -11, 24, 1);
	if (h > 34) {
		face(
			"#fff4d9",
			-13,
			-25,
			-3,
			-47,
			0,
			-49,
			5,
			-46,
			14,
			-28,
			6,
			-33,
			2,
			-26,
			-2,
			-34,
			-7,
			-28,
			-8,
			-32,
		);
		face("#c9d6e5", 1, -48, 5, -46, 14, -28, 6, -33, 2, -26, 4, -38);
	}
	ctx.restore();
}
export function drawLandscape(ctx: Context, grid: string[][], iso: Project) {
	for (const kind of ["water", "rock"]) {
		const cells: Cell[] = [];
		grid.forEach((row, y) => {
			row.forEach((tile, x) => {
				if (tile !== kind) return;
				const edges = sides.flatMap(([dx, dy], i) =>
					grid[y + dy]?.[x + dx] === kind ? [] : [i],
				);
				cells.push({ x, y, depth: x + y, edges });
			});
		});
		if (!cells.length) continue;
		cells.sort((a, b) => a.depth - b.depth);
		const path = outline(cells, iso);
		ctx.save();
		ctx.strokeStyle = kind === "water" ? "#678c3c" : "#777049";
		ctx.lineWidth = 5;
		ctx.stroke(path);
		if (kind === "water") lake(ctx, cells, iso, path);
		else {
			ctx.fillStyle = "#807769";
			ctx.fill(path);
			for (const { x, y, edges } of cells) {
				const p = iso(x, y);
				const height = 56 - edges.length * 12 + ((x * 7 + y * 11) % 17);
				peak(ctx, p.x, p.y + 19, edges.length < 2 ? 39 : 30, height);
				if (edges.includes(1) || edges.includes(2)) {
					peak(ctx, p.x - 9, p.y + 25, 10, 11);
					peak(ctx, p.x + 6, p.y + 26, 7, 7);
				}
			}
		}
		ctx.restore();
	}
}
