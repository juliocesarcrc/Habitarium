import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { Client } from "pg";
import { test } from "node:test";
import assert from "node:assert/strict";
import { individual } from "../dist/server/src/creatures.js";
test("exploração no PostgreSQL, retomada e retorno simultâneo só creditam uma vez", {
	skip: !process.env.TEST_DATABASE_URL,
}, async (t) => {
	const schema = `field_${randomUUID().replaceAll("-", "")}`;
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
	execFileSync(process.execPath, ["dist/server/src/migrate.js"]);
	const { pool, authenticate, colony } = await import(
		"../dist/server/src/accounts.js"
	);
	t.after(() => pool.end());
	const token = await authenticate(
		"register",
		"expedicao",
		randomUUID(),
		"127.0.0.1",
	);
	const { player: p } = await colony(token);
	const c = individual("Bronzim", 3);
	await db.query("UPDATE colonies SET state=state || $1::jsonb WHERE id=$2", [
		{
			creatures: [...p.creatures, c],
			buildings: [...p.buildings, { type: "posto", level: 1, x: 1, y: 1 }],
		},
		p.id,
	]);
	const { player } = await colony(token, {
		action: { type: "explore", team: [c.id] },
		commandId: p.nextCommand,
	});
	const run = player.adventure.run.id;
	assert.equal((await colony(token)).player.adventure.run.id, run);
	await db.query(
		"UPDATE colonies SET state=jsonb_set(state,'{adventure,run,bag,seals}','2') WHERE id=$1",
		[p.id],
	);
	const command = {
		action: { type: "field", run, order: "exit" },
		commandId: player.nextCommand,
	};
	const results = await Promise.all([
		colony(token, command),
		colony(token, command),
	]);
	assert.equal(results.filter((r) => r.stale).length, 1);
	const saved = await colony(token);
	assert.equal(saved.player.exchange.seals, 2);
	assert.equal(saved.player.adventure.run, null);
	assert.equal(
		(
			await db.query(
				"SELECT delta FROM seal_ledger WHERE kind='exploration' AND reference=$1",
				[run],
			)
		).rowCount,
		1,
	);
});
