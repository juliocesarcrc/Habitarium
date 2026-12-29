import { pool, transaction } from "./accounts.js";

const [mode, username] = process.argv.slice(2);
try {
	if (
		!pool ||
		!["grant", "revoke"].includes(mode) ||
		!/^[a-z0-9_]{3,32}$/.test(username ?? "")
	)
		throw Error(
			"Configure DATABASE_URL e use npm run admin -- grant|revoke usuario",
		);
	await transaction(async (db) => {
		await db.query("SELECT pg_advisory_xact_lock(401004)");
		const user = (
			await db.query(
				"SELECT id, banned OR suspended_until>clock_timestamp() AS blocked FROM accounts WHERE username=$1 FOR UPDATE",
				[username],
			)
		).rows[0];
		if (!user) throw Error("Conta inexistente.");
		if (mode === "grant") {
			if (user.blocked) throw Error("Conta bloqueada.");
			await db.query(
				"INSERT INTO administrators(account_id) VALUES($1) ON CONFLICT DO NOTHING",
				[user.id],
			);
		} else {
			await db.query("DELETE FROM administrators WHERE account_id=$1", [
				user.id,
			]);
		}
	});
	console.log(
		mode === "grant"
			? "Administrador autorizado"
			: "Acesso administrativo removido",
		username,
	);
} finally {
	await pool?.end();
}
