import { z } from "zod";

// A connection identifies one provider, merchant and environment for its lifetime.
const identifier = z.string().min(1).max(256).refine((s) => s.trim() === s);
const charge = z.object({
	connection: identifier,
	environment: z.enum(["sandbox", "production"]),
	merchantId: identifier,
	orderId: identifier,
	amountCents: z.int().positive(),
	currency: z.literal("BRL"),
	method: z.literal("pix"),
});
const storedCharge = charge.extend({ paymentId: identifier }).strict();
const observation = storedCharge.extend({
	status: z.enum(["pending", "paid", "expired", "cancelled", "refunded", "disputed"]),
	refundedCents: z.int().nonnegative(),
}).strict();

type Charge = Readonly<z.infer<typeof charge>>;
type StoredCharge = Readonly<z.infer<typeof storedCharge>>;
type Webhook = {
	url: string;
	headers: Readonly<Record<string, string | string[] | undefined>>;
	body: Uint8Array;
};

export interface PixProvider {
	readonly connection: string;
	readonly merchantId: string;
	readonly environment: Charge["environment"];
	create(charge: Charge, idempotencyKey: string): Promise<{
		paymentId: string;
		copyPaste: string;
		expiresAt: number;
	}>;
	// Return only an authenticated reference. The event cannot authorize credit.
	verifyWebhook(request: Webhook): Promise<{ paymentId: string; eventId?: string } | null>;
	lookup(paymentId: string): Promise<z.infer<typeof observation>>;
}

// No adapters are registered by the running game. Never redirect an existing
// order to another provider when its original connection is unavailable.
export function pixConnections(providers: readonly PixProvider[] = []) {
	const registry = new Map<string, PixProvider>();
	for (const provider of providers) {
		const key = identifier.parse(provider.connection);
		if (registry.has(key)) throw Error("Conexão Pix duplicada.");
		registry.set(key, provider);
	}

	// Only call with the charge saved by the server. A match is an observation,
	// not an accounting entry. The future ledger must enforce single settlement.
	async function inspect(saved: StoredCharge) {
		const expected = storedCharge.parse(saved);
		const provider = registry.get(expected.connection);
		if (!provider || provider.environment !== expected.environment ||
			provider.merchantId !== expected.merchantId)
			throw Error("Conexão Pix indisponível para este pedido.");

		const actual = observation.safeParse(await provider.lookup(expected.paymentId));
		if (!actual.success) return "review";
		for (const key of storedCharge.keyof().options) {
			if (actual.data[key] !== expected[key]) return "review";
		}
		const { status, refundedCents } = actual.data;
		if (refundedCents > expected.amountCents || (status === "refunded") !== (refundedCents > 0))
			return "review";
		return status;
	}
	return { inspect };
}
