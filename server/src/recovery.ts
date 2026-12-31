import { randomBytes } from "node:crypto";
import { createTransport } from "nodemailer";
import type { z } from "zod";
import type { accountRequest } from "../../shared/src/protocol.js";
import { digest, limit, passwordHash, pool, Refusal, transaction } from "./accounts.js";

type Recovery = Extract<z.infer<typeof accountRequest>, {
	type: "setEmail" | "verifyEmail" | "forgotPassword" | "resetPassword";
}>;
export const localMail = process.env.MINIMUN_STAGE === "docker";
const origin = "http://127.0.0.1:3002";
const from = "Minimun <contas@minimun.test>";
const smtp = createTransport({ host: "mail", port: 1025, ignoreTLS: true,
	connectionTimeout: 5000, socketTimeout: 10000 });

async function deliver(to: string, kind: "verify" | "reset", token: string) {
	const title = kind === "verify" ? "Confirmar e-mail" : "Redefinir senha";
	if (!localMail || !to.endsWith(".test")) throw new Refusal("MAIL_OFF");
	await smtp.sendMail({
		from, to, subject: `Minimun · ${title}`,
		text: `${title} no Minimun\n\n${origin}/#${kind}=${token}\n\nEste link é pessoal, vale por 15 minutos e só pode ser usado uma vez. Se não fez este pedido, ignore a mensagem.`,
	});
}

export async function recover(msg: Recovery, ip: string, session?: string) {
	if (!pool || !localMail) throw new Refusal("MAIL_OFF");
	limit(`mail:${ip}`, 20);
	const key = randomBytes(32).toString("hex");
	if (msg.type === "setEmail") {
		if (!session) throw new Refusal("EXPIRED");
		if (!msg.email.endsWith(".test")) throw new Refusal("TEST_EMAIL");
		const { rows: [account] } = await pool.query(
			`SELECT a.id,a.password_hash FROM accounts a JOIN sessions s ON s.account_id=a.id
			WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>clock_timestamp()`, [digest(session)]);
		if (!account) throw new Refusal("EXPIRED");
		limit(`email:${account.id}`, 5);
		await passwordHash(msg.password, account.password_hash);
		const saved = await pool.query(
			`UPDATE accounts SET pending_email=$1,verification_hash=$2,verification_until=clock_timestamp()+interval '15 minutes'
			WHERE id=$3 AND password_hash=$4 AND EXISTS (SELECT FROM sessions WHERE token_hash=$5
			AND account_id=$3 AND revoked_at IS NULL AND expires_at>clock_timestamp())`,
			[msg.email, digest(key), account.id, account.password_hash, digest(session)]);
		if (!saved.rowCount) throw new Refusal("EXPIRED");
		try {
			await deliver(msg.email, "verify", key);
		} catch {
			throw new Refusal("MAIL_FAILED");
		}
		return "Abra o link enviado ao novo e-mail em até 15 minutos.";
	}
	if (msg.type === "verifyEmail") {
		try {
			const result = await pool.query(
				`UPDATE accounts SET verified_email=pending_email,pending_email=NULL,verification_hash=NULL,
				verification_until=NULL,reset_hash=NULL,reset_until=NULL
				WHERE verification_hash=$1 AND verification_until>clock_timestamp()`, [digest(msg.token)]);
			if (!result.rowCount) throw new Refusal("INVALID_LINK");
		} catch (error) {
			if ((error as { code?: string }).code === "23505") throw new Refusal("INVALID_LINK");
			throw error;
		}
		return "E-mail confirmado. Você já pode usá-lo para recuperar a senha.";
	}
	if (msg.type === "forgotPassword") {
		const result = await pool.query(
			`UPDATE accounts SET reset_hash=$1,reset_until=clock_timestamp()+interval '15 minutes'
			WHERE verified_email=$2 AND (reset_until IS NULL OR reset_until<=clock_timestamp()+interval '14 minutes')`,
			[digest(key), msg.email]);
		if (result.rowCount)
			void deliver(msg.email, "reset", key).catch(() => console.error("reset_delivery_failed"));
		return "Se o e-mail estiver confirmado, você receberá um link válido por 15 minutos. Aguarde um minuto antes de pedir outro.";
	}
	const hash = digest(msg.token);
	const valid = await pool.query("SELECT 1 FROM accounts WHERE reset_hash=$1 AND reset_until>clock_timestamp()", [hash]);
	if (!valid.rowCount) throw new Refusal("INVALID_LINK");
	const password = await passwordHash(msg.password);
	await transaction(async (db) => {
		const { rows: [account] } = await db.query(
			`UPDATE accounts SET password_hash=$1,reset_hash=NULL,reset_until=NULL,
			verification_hash=NULL,verification_until=NULL,pending_email=NULL
			WHERE reset_hash=$2 AND reset_until>clock_timestamp() RETURNING id`, [password, hash]);
		if (!account) throw new Refusal("INVALID_LINK");
		await db.query("UPDATE sessions SET revoked_at=now() WHERE account_id=$1 AND revoked_at IS NULL", [account.id]);
		await db.query("DELETE FROM admin_sessions WHERE account_id=$1", [account.id]);
	});
	return "Senha alterada. Entre novamente com a nova senha.";
}
