import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

test("Docker preserva os segredos e recusa credenciais divergentes ou ausentes", (t) => {
	const cwd = mkdtempSync(join(tmpdir(), "minimun-secrets-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const envFile = join(cwd, ".env.homolog.docker");
	const mounted = join(cwd, ".homolog", "docker-secrets", "homolog_app");
	const run = () => spawnSync(process.execPath, [resolve("scripts/homolog.mjs"), "docker-config"], { cwd });
	const config = (app) => `HOMOLOG_OWNER_PASSWORD=${"a".repeat(64)}\nHOMOLOG_APP_PASSWORD=${app}\n`;
	const original = "b".repeat(64);
	writeFileSync(envFile, config(original));
	assert.equal(run().status, 0);
	assert.equal(run().status, 0);
	writeFileSync(envFile, config("c".repeat(64)));
	assert.equal(run().status, 1);
	assert.equal(readFileSync(mounted, "utf8"), original);
	renameSync(envFile, join(cwd, "saved"));
	assert.equal(run().status, 1);
	assert.equal(existsSync(envFile), false);
});
