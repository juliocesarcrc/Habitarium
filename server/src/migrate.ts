import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { Client } from "pg";
const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw Error("Defina DATABASE_URL");
const db = new Client({ connectionString, connectionTimeoutMillis: 5000 });
try {
	await db.connect();
	await db.query("BEGIN");
	await db.query("SELECT pg_advisory_xact_lock(401001)");
	await db.query(
		"CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())",
	);
	const files = (await readdir("server/migrations"))
		.filter((f) => /^\d{3}_\w+\.sql$/.test(f))
		.sort();
	const applied = await db.query(
		"SELECT name, checksum FROM schema_migrations ORDER BY name",
	);
	if (applied.rows.length > files.length) throw Error("Migração ausente");
	for (const [index, file] of files.entries()) {
		const sql = (await readFile(`server/migrations/${file}`, "utf8"))
			.replace(/^\uFEFF/, "")
			.replaceAll("\r\n", "\n");
		const checksum = createHash("sha256").update(sql).digest("hex");
		const row = applied.rows[index];
		if (row) {
			if (row.name !== file || row.checksum !== checksum)
				throw Error("Histórico divergente");
			continue;
		}
		await db.query(sql);
		await db.query(
			"INSERT INTO schema_migrations(name,checksum) VALUES($1,$2)",
			[file, checksum],
		);
	}
	await db.query("COMMIT");
	console.log("Migrações aplicadas", files.length - applied.rows.length);
} catch (error) {
	await db.query("ROLLBACK").catch(() => undefined);
	console.error(
		"Falha de migração",
		error instanceof Error && "code" in error
			? error.code
			: "verifique conexão e histórico",
	);
	process.exitCode = 1;
} finally {
	await db.end();
}
