import assert from "node:assert/strict";
import test from "node:test";
import { pixConnections } from "../dist/server/src/payments/pix.js";

const saved = {
	connection: "sandbox-a", environment: "sandbox", merchantId: "recebedor",
	orderId: "pedido-1", paymentId: "123", method: "pix", amountCents: 990, currency: "BRL",
};
function adapter(t, charge, patch = {}) {
	return {
		connection: charge.connection, merchantId: charge.merchantId, environment: charge.environment,
		lookup: t.mock.fn(async () => ({ ...charge, status: "paid", refundedCents: 0, ...patch })),
	};
}

test("Pix sem fornecedor, conexão duplicada ou conta incompatível falha sem consulta", async (t) => {
	const a = adapter(t, saved);
	assert.throws(() => pixConnections([a, a]), /duplicada/);
	await assert.rejects(pixConnections().inspect(saved), /indisponível/);
	for (const change of [{ merchantId: "outra" }, { environment: "production" }, { amountCents: 1.5 }])
		await assert.rejects(pixConnections([a]).inspect({ ...saved, ...change }));
	assert.equal(a.lookup.mock.callCount(), 0);
});

test("dois fornecedores com o mesmo ID de pagamento permanecem isolados", async (t) => {
	const other = { ...saved, connection: "sandbox-b", orderId: "pedido-2" };
	const a = adapter(t, saved);
	const b = adapter(t, other, { status: "pending" });
	const registry = pixConnections([b, a]);
	assert.equal(await registry.inspect(saved), "paid");
	assert.equal(await registry.inspect(other), "pending");
	a.lookup.mock.mockImplementation(async () => { throw Error("offline"); });
	await assert.rejects(registry.inspect(saved), /offline/);
	assert.equal(b.lookup.mock.callCount(), 1);
});

test("consulta Pix separa divergências, devoluções e estados sem confirmação", async (t) => {
	for (const patch of [
		{ connection: "outra" }, { merchantId: "outro" }, { environment: "production" },
		{ orderId: "outro" }, { paymentId: "456" }, { amountCents: 991 }, { amountCents: "990" },
		{ currency: "USD" }, { method: "card" }, { status: "unknown" }, { refundedCents: 100 },
		{ status: "refunded", refundedCents: 991 }, { status: "refunded", refundedCents: 0 },
	]) {
		assert.equal(await pixConnections([adapter(t, saved, patch)]).inspect(saved), "review");
	}
	for (const status of ["disputed", "expired", "cancelled", "refunded"]) {
		const a = adapter(t, saved, { status, refundedCents: status === "refunded" ? 990 : 0 });
		assert.equal(await pixConnections([a]).inspect(saved), status);
	}
});
