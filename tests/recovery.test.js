import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import test from "node:test";
import { Client } from "pg";

test("recuperação expira, admite um uso e encerra sessões do jogo e do painel", {
	skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
	const schema = `recovery_${randomUUID().replaceAll("-", "")}`;
	const url = new URL(process.env.TEST_DATABASE_URL);
	const db = new Client({ connectionString: url.href });
	await db.connect();
	await db.query(`CREATE SCHEMA ${schema}`);
	t.after(async () => {
		await db.query(`DROP SCHEMA ${schema} CASCADE`);
		await db.end();
	});
	await db.query(`SET search_path TO ${schema}`);
	url.searchParams.set("options", `-c search_path=${schema},pg_catalog`);
	process.env.DATABASE_URL = url.href;
	process.env.MINIMUN_STAGE = "docker";
	execFileSync(process.execPath, ["dist/server/src/migrate.js"]);
	const { recover } = await import("../dist/server/src/recovery.js");
	const { pool, digest, authenticate } = await import("../dist/server/src/accounts.js");
	t.after(() => pool.end());
	const previous = randomUUID();
	await authenticate("register", "test_user", previous, "local");
	await db.query("INSERT INTO administrators(account_id) SELECT id FROM accounts");
	await authenticate("login", "test_user", previous, "local", true);
	const token = randomBytes(32).toString("hex");
	const password = randomUUID();
	const reset = () => recover({ type: "resetPassword", token, password }, "local");
	await db.query("UPDATE accounts SET reset_hash=$1,reset_until=now()-interval '1 minute'", [digest(token)]);
	await assert.rejects(reset, /INVALID_LINK/);
	await db.query("UPDATE accounts SET reset_until=now()+interval '1 minute'");
	const results = await Promise.allSettled([reset(), reset()]);
	assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
	await assert.rejects(reset, /INVALID_LINK/);
	assert.equal((await db.query("SELECT FROM sessions WHERE revoked_at IS NULL")).rowCount, 0);
	assert.equal((await db.query("SELECT FROM admin_sessions")).rowCount, 0);
	await assert.rejects(authenticate("login", "test_user", previous, "local"), /AUTH_FAILED/);
	await authenticate("login", "test_user", password, "local");
});
