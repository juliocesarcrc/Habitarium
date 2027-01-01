import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { networkConfig } from "./docker-network.mjs";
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
delete env.HOMOLOG_PUBLIC_IP;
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
const base = ["compose", "--env-file", ".env.homolog.docker", "-f", "compose.homolog.yaml"];
function compose(...args) {
	const overrides = env.HOMOLOG_PUBLIC_IP ? ["-f", "compose.homolog.public.yaml"]
		: env.HOMOLOG_LAN_IP ? ["-f", "compose.homolog.lan.yaml"] : [];
	run(docker, ...base, ...overrides, ...args);
}
function stopGateway() {
	// The base project does not declare the optional gateway. Stop only that
	// service, even when the previous IP and certificate are no longer present.
	const services = execFileSync(docker, [...base, "ps", "--orphans", "--format", "{{.Service}} {{.ID}}"], {
		env, windowsHide: true, encoding: "utf8",
	});
	for (const match of services.matchAll(/^gateway ([a-f0-9]{12,64})$/gm)) run(docker, "stop", match[1]);
}
if (action === "up" || action === "validate") run(process.execPath, "scripts/homolog.mjs", "docker-config");
if (action === "admin") run(process.execPath, "scripts/homolog.mjs", "docker-secrets");
if (action === "up" || action === "validate") {
	const mode = process.argv[3] ?? "local";
	Object.assign(env, networkConfig(mode, parseEnv(readFileSync(".env.homolog.docker", "utf8"))));
	if (mode === "public" && (!existsSync(".homolog/game.crt") || !existsSync(".homolog/docker-secrets/game.pem")))
		throw Error("Certificado ausente. Use npm run homolog:docker para acesso local.");
	console.log(`Modo de rede da homologação: ${mode}`);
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
if (action === "stop") {
	stopGateway();
	compose("stop");
}
if (action === "up") {
	run(docker, "info", "--format", "{{.OSType}}");
	compose("build", "migrate");
	if (!env.HOMOLOG_PUBLIC_IP) stopGateway();
	compose("up", "--no-build", "--detach", "--wait", "--wait-timeout", "120");
	run(process.execPath, "scripts/check-homolog.mjs", "docker");
}
