import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import {
	emptySocial,
	changeSocial,
	notify,
} from "../dist/server/src/social.js";
const user = () => ({ id: randomUUID(), name: "Ana", social: emptySocial() });
test("visitas persistentes exigem o vínculo atual e bloqueio apaga ambas as direções", () => {
	const a = user(), b = user();
	const invite = { kind: "invite", target: b.id };
	assert.ok(changeSocial(a, b, invite, 0));
	const link = a.social.links[0].id;
	const grant = { kind: "friendVisit", link, target: b.id, allow: true };
	assert.equal(changeSocial(a, b, grant, 1), null);
	assert.ok(changeSocial(b, a, {kind:"accept", link, target:a.id}, 2));
	assert.ok(changeSocial(a, b, grant, 3));
	assert.ok(changeSocial(b, a, {...grant, target:a.id}, 4));
	assert.ok(changeSocial(a, b, {kind:"block", target:b.id}, 5));
	assert.deepEqual(a.social.links, []);
	assert.deepEqual(b.social.links, []);
	assert.ok(changeSocial(a, b, {kind:"unblock", target:b.id}, 6));
	assert.ok(changeSocial(a, b, invite, 61000));
	assert.ok(changeSocial(b, a, {kind:"accept", link:b.social.links[0].id, target:a.id}, 61001));
	assert.equal(changeSocial(a, b, grant, 61002), null);
	assert.ok(!b.social.links[0].canVisit && !a.social.links[0].canVisit);
});

test("convites cruzados, recusados, cancelados e substituídos não criam amizades indevidas", () => {
	const a = user(),
		b = user();
	const invite = { kind: "invite", target: b.id };
	assert.ok(changeSocial(a, b, invite, 0));
	assert.equal(changeSocial(b, a, { kind: "invite", target: a.id }, 1), null);
	const link = a.social.links[0].id;
	assert.equal(
		changeSocial(b, a, { kind: "cancel", target: a.id, link }, 1),
		null,
	);
	assert.ok(changeSocial(b, a, { kind: "decline", target: a.id, link }, 1));
	assert.equal(changeSocial(a, b, invite, 59999), null);
	assert.ok(changeSocial(a, b, invite, 60000));
	assert.equal(
		changeSocial(b, a, { kind: "accept", target: a.id, link }, 60001),
		null,
	);
	assert.ok(
		changeSocial(
			a,
			b,
			{ kind: "cancel", target: b.id, link: a.social.links[0].id },
			60002,
		),
	);
	assert.deepEqual(a.social.links, []);
	assert.deepEqual(b.social.links, []);
});
test("limite de convites por conta e leitura não apagam alertas mais recentes", () => {
	const a = user();
	for (let i = 0; i < 11; i++) {
		const b = user();
		assert.equal(
			!!changeSocial(a, b, { kind: "invite", target: b.id }, i),
			i < 10,
		);
	}
	for (let i = 0; i < 32; i++) notify(a.social, String(i), i);
	const n = a.social.notifications;
	assert.equal(n.length, 30);
	assert.ok(
		changeSocial(a, undefined, { kind: "read", through: n[1].id }, 100),
	);
	assert.equal(n[0].read, false);
	assert.ok(n.slice(1).every((alert) => alert.read));
});

test("bloqueios independentes apagam vínculos sem restaurá-los ao desbloquear", () => {
	const a = user(),
		b = user();
	const act = (x, y, kind) =>
		changeSocial(x, y, { kind, target: y.id }, 100000);
	assert.ok(act(a, b, "invite"));
	assert.ok(act(b, a, "block"));
	assert.deepEqual(a.social.links, []);
	assert.deepEqual(b.social.links, []);
	assert.ok(act(a, b, "block"));
	assert.ok(act(b, a, "unblock"));
	assert.equal(act(b, a, "invite"), null);
	assert.ok(act(a, b, "unblock"));
	assert.ok(act(b, a, "invite"));
});
test("chat rejeita texto invisível, controles, tamanho excessivo e campos extras", async () => {
	const { accountRequest } = await import("../dist/shared/src/protocol.js");
	for (const text of ["   ", "a\nb", "\u200b", "\u202e", "a".repeat(201)]) {
		assert.equal(
			accountRequest.safeParse({ v: 1, type: "chat", text }).success,
			false,
		);
	}
	assert.ok(
		accountRequest.safeParse({ v: 1, type: "chat", text: "Olá!" }).success,
	);
});
