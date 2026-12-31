import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { parseEnv } from "node:util";
import { join } from "node:path";

const action = process.argv[2];
if (!["up", "stop", "validate", "admin"].includes(action)) throw Error("Ação inválida.");
const local = join(process.env.LOCALAPPDATA ?? "", "Programs", "DockerDesktop", "resources", "bin", "docker.exe");
const docker = process.platform === "win32" && existsSync(local) ? local : "docker";
const env = { ...process.env };
// Compose dá precedência às variáveis herdadas sobre o arquivo de credenciais.
delete env.HOMOLOG_OWNER_PASSWORD;
delete env.HOMOLOG_APP_PASSWORD;
delete env.HOMOLOG_LAN_IP;
function run(program, ...args) {
	const result = spawnSync(program, args, {
		stdio: "inherit", env, windowsHide: true,
		timeout: args[0] === "info" ? 15000 : undefined,
	});
	if (result.error?.code === "ETIMEDOUT") {
		console.error("Docker não respondeu em 15 segundos. Confira o mecanismo Linux no Docker Desktop.");
		process.exit(1);
	}
	if (result.error) throw result.error;
	if (result.status !== 0) process.exit(result.status ?? 1);
}
function compose(...args) {
	const overrides = env.HOMOLOG_LAN_IP ? ["-f", "compose.homolog.lan.yaml"] : [];
	run(docker, "compose", "--env-file", ".env.homolog.docker", "-f", "compose.homolog.yaml", ...overrides, ...args);
}
if (action === "up" || action === "validate") run(process.execPath, "scripts/homolog.mjs", "docker-config");
if (action === "admin") run(process.execPath, "scripts/homolog.mjs", "docker-secrets");
if (action === "up" || action === "validate") {
	const ip = parseEnv(readFileSync(".env.homolog.docker", "utf8")).HOMOLOG_LAN_IP;
	if (ip) {
		const localIP = Object.values(networkInterfaces()).flat().some(
			(nic) => nic && !nic.internal && nic.family === "IPv4" && nic.address === ip,
		);
		if (!localIP || !/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip))
			throw Error("HOMOLOG_LAN_IP deve ser o IPv4 privado de uma interface ativa deste computador.");
		env.HOMOLOG_LAN_IP = ip;
	}
}
compose("config", "--quiet");
if (action === "admin") {
	const [mode, username] = process.argv.slice(3);
	if (mode === "list" && process.argv.length === 4) {
		compose("exec", "-T", "db", "psql", "-U", "homolog_owner", "-d", "minimun_homolog",
			"-c", "SELECT username, granted_at FROM administrators a JOIN accounts u ON u.id=a.account_id ORDER BY username");
	} else if (["grant", "revoke"].includes(mode) && process.argv.length === 5 && /^[a-z0-9_]{3,32}$/.test(username)) {
		compose("run", "--rm", "--no-deps", "-T", "migrate", "node", "scripts/homolog.mjs", "docker-admin", mode, username);
	} else {
		throw Error("Use list, grant usuario ou revoke usuario.");
	}
}
if (action === "stop") compose("stop");
if (action === "up") {
	run(docker, "info", "--format", "{{.OSType}}");
	compose("build", "migrate");
	compose("up", "--no-build", "--detach", "--wait", "--wait-timeout", "120");
	run(process.execPath, "scripts/check-homolog.mjs", "docker");
}
