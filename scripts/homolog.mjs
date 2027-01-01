import { execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseEnv } from "node:util";
import { Client } from "pg";

const task = process.argv[2];
const docker = ["docker-setup", "docker-serve", "docker-admin"].includes(task);
const provision = task === "docker-config" || task === "docker-secrets";
const file = provision ? ".env.homolog.docker" : ".env.homolog";
const root = resolve(".homolog");
const data = join(root, "data");
const bin = process.env.PG_BIN ?? (process.platform === "win32"
	? "C:/Program Files/PostgreSQL/19/bin" : "");
const database = "minimun_homolog";
const address = docker ? "db:5432" : "127.0.0.1:55432";
const owner = "homolog_owner";
const app = "homolog_app";
const secret = () => randomBytes(32).toString("hex");

if (task === "setup" || task === "docker-config") {
	if (!existsSync(file)) {
		if (existsSync(provision ? join(root, "docker-secrets") : data))
			throw Error("Restaure o arquivo de credenciais original da homologação.");
		writeFileSync(file, `HOMOLOG_OWNER_PASSWORD=${secret()}\nHOMOLOG_APP_PASSWORD=${secret()}\n`, {
			flag: "wx", mode: 0o600,
		});
	}
}
const config = docker ? {} : parseEnv(readFileSync(file, "utf8"));
function password(user) {
	const value = docker
		? readFileSync(`/run/secrets/${user}`, "utf8").trimEnd()
		: user === owner ? config.HOMOLOG_OWNER_PASSWORD : config.HOMOLOG_APP_PASSWORD;
	if (!/^[a-f0-9]{64}$/.test(value ?? "")) throw Error("Credencial de homologação inválida.");
	return value;
}
if (provision) {
	if (password(owner) === password(app)) throw Error("Use credenciais distintas para proprietário e aplicação.");
	const directory = join(root, "docker-secrets");
	// The private directory protects host access. Compose mounts each file
	// separately for the non-root container user, whose UID can differ.
	mkdirSync(directory, { recursive: true, mode: 0o700 });
	for (const role of [owner, app]) {
		const target = join(directory, role);
		if (!existsSync(target)) {
			writeFileSync(target, password(role), { flag: "wx", mode: 0o444 });
		} else if (readFileSync(target, "utf8") !== password(role)) {
			throw Error("Segredo Docker divergente. Confira a cópia de segurança antes de continuar.");
		}
	}
	process.exit(0);
}
function url(user, name = database) {
	return `postgresql://${user}:${password(user)}@${address}/${name}`;
}
function pg(tool, args, options = {}) {
	execFileSync(join(bin, tool), args, { windowsHide: true, stdio: "inherit", ...options });
}
async function startDatabase() {
	mkdirSync(root, { recursive: true });
	if (!existsSync(join(data, "PG_VERSION"))) {
		const pw = join(root, "init-password");
		writeFileSync(pw, password(owner), { flag: "wx", mode: 0o600 });
		try {
			pg("initdb", ["-D", data, "-U", owner, "--pwfile", pw, "--auth=scram-sha-256", "-E", "UTF8", "--no-locale"]);
		} finally {
			unlinkSync(pw);
		}
	}
	if (existsSync(join(data, "postmaster.pid"))) {
		try {
			const running = await connect(owner, "postgres");
			await running.end();
			return;
		} catch (error) {
			if (error.code !== "ECONNREFUSED") throw error;
		}
	}
	try {
		pg("pg_ctl", ["-D", data, "status"], { stdio: "ignore" });
	} catch (error) {
		if (error.status !== 3) throw error;
		pg("pg_ctl", ["-D", data, "-l", join(root, "postgres.log"), "-o", "-h 127.0.0.1 -p 55432", "-w", "start"]);
	}
}
async function connect(user, name) {
	const db = new Client({ connectionString: url(user, name), connectionTimeoutMillis: 5000 });
	await db.connect();
	return db;
}
async function setup() {
	if (!docker) await startDatabase();
	const cluster = await connect(owner, "postgres");
	try {
		if (!(await cluster.query("SELECT 1 FROM pg_database WHERE datname=$1", [database])).rowCount) {
			await cluster.query("CREATE DATABASE minimun_homolog");
		} else if (!docker) {
			backup();
		}
		if (!(await cluster.query("SELECT 1 FROM pg_roles WHERE rolname=$1", [app])).rowCount) {
			// Only the validated hexadecimal secret is interpolated.
			await cluster.query(`CREATE ROLE homolog_app LOGIN PASSWORD '${password(app)}'`);
		}
		await cluster.query("ALTER ROLE homolog_app SET statement_timeout='10s'");
	} finally {
		await cluster.end();
	}
	execFileSync(process.execPath, ["dist/server/src/migrate.js"], {
		stdio: "inherit", env: { ...process.env, DATABASE_URL: url(owner) },
	});
	const db = await connect(owner);
	try {
		await db.query(`
			REVOKE CREATE ON SCHEMA public FROM PUBLIC;
			GRANT CONNECT ON DATABASE minimun_homolog TO homolog_app;
			GRANT USAGE ON SCHEMA public TO homolog_app;
			GRANT SELECT, INSERT, UPDATE ON accounts, sessions, colonies, inventory TO homolog_app;
			GRANT SELECT, INSERT ON seal_ledger, player_reports, admin_events TO homolog_app;
			GRANT SELECT ON administrators, admin_role_history, schema_migrations, seal_discrepancies TO homolog_app;
			GRANT SELECT, INSERT, DELETE ON admin_sessions TO homolog_app;
			-- SELECT FOR SHARE requires UPDATE permission on at least one column.
			GRANT UPDATE (granted_at) ON administrators TO homolog_app;
			GRANT UPDATE (expires_at) ON admin_sessions TO homolog_app;
		`);
	} finally {
		await db.end();
	}
	await check();
}
function backup() {
	const target = join(root, "backups");
	mkdirSync(target, { recursive: true });
	const path = join(target, `homolog-${Date.now()}.dump`);
	pg("pg_dump", ["-h", "127.0.0.1", "-p", "55432", "-U", owner, "-Fc", "-f", `${path}.partial`, database], {
		env: { ...process.env, PGPASSWORD: password(owner) },
	});
	renameSync(`${path}.partial`, path);
	console.log(path);
	return path;
}
async function verifyBackup() {
	const path = backup();
	const temporary = `restore_${randomBytes(12).toString("hex")}`;
	const cluster = await connect(owner, "postgres");
	try {
		await cluster.query(`CREATE DATABASE ${temporary}`);
		try {
			pg("pg_restore", ["-h", "127.0.0.1", "-p", "55432", "-U", owner,
				"--exit-on-error", "--single-transaction", "-d", temporary, path], {
				env: { ...process.env, PGPASSWORD: password(owner) },
			});
			const db = await connect(owner, temporary);
			try {
				const { rows: [report] } = await db.query(`
					SELECT (SELECT count(*) FROM schema_migrations) AS migrations,
						(SELECT count(*) FROM colonies) AS colonies,
						(SELECT count(*) FROM seal_discrepancies) AS discrepancies`);
				if (report.discrepancies !== "0" || report.migrations === "0")
					throw Error("Restauração inconsistente.");
				console.log(JSON.stringify(report));
			} finally {
				await db.end();
			}
			// Validate the restored migration checksums without touching the live database.
			execFileSync(process.execPath, ["dist/server/src/migrate.js"], {
				stdio: "inherit", env: { ...process.env, DATABASE_URL: url(owner, temporary) },
			});
		} finally {
			await cluster.query(`DROP DATABASE ${temporary}`);
		}
	} finally {
		await cluster.end();
	}
}
async function check() {
	const db = await connect(app);
	try {
		const { rows: [role] } = await db.query(`
			SELECT current_database() AS name, rolsuper OR rolcreatedb OR rolcreaterole
				OR has_table_privilege(current_user,'seal_ledger','DELETE')
				OR has_table_privilege(current_user,'schema_migrations','INSERT') AS privileged
			FROM pg_roles WHERE rolname=current_user`);
		if (role.name !== database || role.privileged) throw Error("Banco ou permissões inválidas.");
		await db.query("SELECT id FROM colonies LIMIT 0");
		// The administrative dashboard reads this view on every login.
		await db.query("SELECT 1 FROM seal_discrepancies LIMIT 0");
	} finally {
		await db.end();
	}
}
switch (task) {
	case "setup":
	case "docker-setup":
		await setup();
		break;
	case "serve":
	case "serve-https":
	case "docker-serve":
		await check();
		process.env.HOMOLOG_TLS = task === "serve-https" ? "1" : "0";
		process.env.DATABASE_URL = url(app);
		process.env.LAN_IP = "";
		process.env.PORT = docker ? "3002" : "3001";
		process.env.MINIMUN_STAGE = docker ? "docker" : "local";
		await import("../dist/server/src/server.js");
		break;
	case "backup":
		backup();
		break;
	case "verify-backup":
		await verifyBackup();
		break;
	case "admin":
	case "docker-admin":
		execFileSync(process.execPath, ["dist/server/src/adminRole.js", ...process.argv.slice(3)], {
			stdio: "inherit", env: { ...process.env, DATABASE_URL: url(owner) },
		});
		break;
	case "stop":
		pg("pg_ctl", ["-D", data, "-w", "stop"]);
		break;
	default:
		throw Error("Comando de homologação desconhecido.");
}
