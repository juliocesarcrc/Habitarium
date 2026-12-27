import assert from "node:assert/strict";
import test from "node:test";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
test("restrições de conta, sessão, colônia e inventário", {
	skip: !process.env.TEST_DATABASE_URL,
}, async () => {
	const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
	await db.connect();
	try {
		await db.query("BEGIN");
		const username = randomUUID().replaceAll("-", "");
		const account = await db.query(
			"INSERT INTO accounts(username,password_hash) VALUES($1,'fixture') RETURNING id",
			[username],
		);
		const id = account.rows[0].id;
		const colony = await db.query(
			"INSERT INTO colonies(account_id,name,state) VALUES($1,'Teste','{}') RETURNING id",
			[id],
		);
		const inventory =
			"INSERT INTO inventory(colony_id,resource,quantity) VALUES($1,'madeira',$2)";
		const cid = colony.rows[0].id;
		async function invalid(sql, params, code) {
			await db.query("SAVEPOINT validation");
			await assert.rejects(db.query(sql, params), { code });
			await db.query("ROLLBACK TO validation");
		}
		await invalid(inventory, [cid, -1], "23514");
		await invalid(inventory, [randomUUID(), 1], "23503");
		await db.query(inventory, [cid, 10]);
		await invalid(inventory, [cid, 11], "23505");
		await invalid(
			"INSERT INTO colonies(account_id,name,state) VALUES($1,'Teste','{}')",
			[id],
			"23505",
		);
		await invalid(
			"INSERT INTO sessions(account_id,token_hash,expires_at) VALUES($1,$2,now())",
			[id, Buffer.alloc(32)],
			"23514",
		);
	} finally {
		await db.query("ROLLBACK");
		await db.end();
	}
});
