import { readFile } from "node:fs/promises";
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
			"INSERT INTO colonies(account_id,name,state) VALUES($1,'Teste',jsonb_build_object('exchange',jsonb_build_object('seals',0))) RETURNING id",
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
			"INSERT INTO colonies(account_id,name,state) VALUES($1,'Teste',jsonb_build_object('exchange',jsonb_build_object('seals',0)))",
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

test("migração de selos preserva saldo gasto e restaura vitórias antigas uma única vez", {
	skip: !process.env.TEST_DATABASE_URL,
}, async () => {
	const db = new Client({ connectionString: process.env.TEST_DATABASE_URL });
	await db.connect();
	try {
		const schema = `seals_${randomUUID().replaceAll("-", "")}`;
		await db.query("BEGIN");
		await db.query(`CREATE SCHEMA ${schema}`);
		await db.query(`SET LOCAL search_path TO ${schema}`);
		await db.query((await readFile("server/migrations/001_accounts.sql", "utf8")).trimStart());
		for (const [name, exchange] of [["spent", { seals: 0 }], ["saved", { seals: 17 }], ["legacy", undefined]]) {
			await db.query(
				"WITH a AS (INSERT INTO accounts(username,password_hash) VALUES($1,'fixture') RETURNING id) INSERT INTO colonies(account_id,name,state) SELECT id,$1,$2 FROM a",
				[name, { exchange, combat: { cleared: ["grove", "grove", "marsh"] } }],
			);
		}
		await db.query((await readFile("server/migrations/003_seal_ledger.sql", "utf8")).trimStart());
		const balances = await db.query(
			"SELECT name,delta::int FROM seal_ledger JOIN colonies ON id=colony_id ORDER BY name",
		);
		assert.deepEqual(balances.rows, [
			{ name: "legacy", delta: 5 },
			{ name: "saved", delta: 17 },
			{ name: "spent", delta: 0 },
		]);
		await db.query("SET CONSTRAINTS ALL IMMEDIATE");
		assert.equal((await db.query("SELECT * FROM seal_discrepancies")).rowCount, 0);
	} finally {
		await db.query("ROLLBACK");
		await db.end();
	}
});
