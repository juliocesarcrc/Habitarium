import { randomUUID } from "node:crypto";
import type { Deal, Rarity } from "../../shared/src/protocol.js";
import { eggRarity, type Egg } from "./breeding.js";
import { housing } from "./creatures.js";
import { eggMarket } from "./config/reproduction.config.js";

type Listing = {
	id: string;
	egg: string;
	rarity: Rarity;
	price: number;
	fee: number;
	listedAt: number;
	expiresAt: number;
};
type Receipt = {
	other: string;
	at: number;
	sent: Rarity | null;
	received: Rarity | null;
	listing?: string;
	price?: number;
	fee?: number;
	seals?: number;
};
export function emptyExchange() {
	return { seals: 0, listings: [] as Listing[], history: [] as Receipt[] };
}
type Book = ReturnType<typeof emptyExchange>;
export function restoreExchange(book?: Book, cleared: string[] = []): Book {
	if (book?.listings) return book;
	// Propostas anteriores não autorizam uma venda. Preserve o histórico e as vitórias.
	const restored = emptyExchange();
	restored.history = book?.history ?? [];
	if (book?.seals !== undefined) restored.seals = book.seals;
	else
		for (const id of new Set(cleared))
			restored.seals += eggMarket.firstWins[id] ?? 0;
	return restored;
}
// Anúncios anteriores aos prazos mantêm a taxa original durante as primeiras 24 h.
export const legacyListingMs = 24 * 3_600_000;
export function expireListings(book: Book, now: number) {
	let changed = false;
	for (const item of book.listings) {
		if (item.expiresAt === undefined) {
			item.expiresAt = item.listedAt + legacyListingMs;
			changed = true;
		}
		if (!(item.expiresAt > now)) changed = true;
	}
	if (changed) book.listings = book.listings.filter((item) => item.expiresAt > now);
	return changed;
}

type Side = {
	id: string;
	name: string;
	eggs: Egg[];
	exchange: Book;
	buildings: Parameters<typeof housing>[0];
	creatures: unknown[];
	nests: unknown[];
};
function record(book: Book, receipt: Receipt) {
	book.seals += receipt.seals ?? 0;
	book.history.unshift(receipt);
	book.history = book.history.slice(0, 20);
}
export function exchangeEggs(
	actor: Side,
	seller: Side | undefined,
	deal: Deal,
	now: number,
) {
	const book = actor.exchange;
	expireListings(book, now);
	if (deal.kind === "list") {
		const egg = actor.eggs.find((e) => e.id === deal.egg && e.readyAt === null);
		const term = eggMarket.terms.find((option) => option.hours === deal.hours);
		if (!term) return null;
		const fee = Math.ceil((deal.price * term.feePercent) / 100);
		if (
			!egg ||
			!Number.isSafeInteger(deal.price) ||
			deal.price <= fee ||
			deal.price > eggMarket.maxPrice ||
			fee !== deal.fee ||
			book.listings.length >= eggMarket.maxListings ||
			book.listings.some((o) => o.egg === egg.id)
		)
			return null;
		book.listings.push({
			id: randomUUID(),
			egg: egg.id,
			rarity: eggRarity(egg),
			price: deal.price,
			fee,
			listedAt: now,
			expiresAt: now + term.hours * 3_600_000,
		});
		return "Ovo anunciado.";
	}
	if (deal.kind === "cancel") {
		const i = book.listings.findIndex((l) => l.id === deal.listing);
		if (i < 0) return null;
		book.listings.splice(i, 1);
		return "Anúncio retirado sem custo.";
	}
	if (!seller || seller.id !== deal.seller || actor.id === seller.id)
		return null;
	const sale = seller.exchange;
	expireListings(sale, now);
	const listing = sale.listings.find((l) => l.id === deal.listing);
	if (
		!listing ||
		!Number.isSafeInteger(book.seals) ||
		!Number.isSafeInteger(sale.seals) ||
		sale.seals < 0 ||
		!Number.isSafeInteger(listing.price) ||
		listing.price > eggMarket.maxPrice ||
		!Number.isSafeInteger(listing.fee) ||
		listing.fee < 0 ||
		listing.price !== deal.price ||
		book.seals < listing.price ||
		actor.creatures.length + actor.eggs.length + actor.nests.length >=
			housing(actor.buildings)
	)
		return null;
	const egg = seller.eggs.find(
		(e) => e.id === listing.egg && e.readyAt === null,
	);
	const { price, fee, rarity, id } = listing;
	const net = price - fee;
	if (
		!egg ||
		eggRarity(egg) !== rarity ||
		net <= 0 ||
		!Number.isSafeInteger(sale.seals + net)
	)
		return null;
	sale.listings.splice(sale.listings.indexOf(listing), 1);
	seller.eggs.splice(seller.eggs.indexOf(egg), 1);
	actor.eggs.push(egg);
	record(book, {
		listing: id,
		at: now,
		other: seller.name,
		price,
		sent: null,
		received: rarity,
		seals: -price,
	});
	record(sale, {
		listing: id,
		at: now,
		other: actor.name,
		price,
		fee,
		sent: rarity,
		received: null,
		seals: net,
	});
	return "Compra concluída. Ovo guardado.";
}
