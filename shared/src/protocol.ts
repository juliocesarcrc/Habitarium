import { z } from "zod";
import { version } from "./version.js";
export const rarities = [
	"Comum",
	"Incomum",
	"Rara",
	"Épica",
	"Lendária",
] as const;
export type Rarity = (typeof rarities)[number];
export const size = 14;
export const motionMs = 1000;
// Each colony's actual boundary is checked against its own terrain.
const coordinate = z.int().min(0);
const action = z.discriminatedUnion("type", [
	z.strictObject({
		type: z.literal("tutorial"),
		page: z.string().regex(/^[a-z][a-z0-9-]{0,31}$/),
		finished: z.boolean(),
	}),
	z.strictObject({ type: z.literal("explore"), team: z.array(z.uuid()).min(1).max(3) }),
	z.strictObject({ type: z.literal("unpack") }),
	z.strictObject({
		type: z.literal("field"), run: z.uuid(), unit: z.uuid().optional(),
		order: z.enum(["move","target","skill","camp","loot","exit","abandon","potion","mode"]),
		at: z.int().min(0).max(3135).optional(),
		mode: z.enum(["defensive","aggressive","careful","manual"]).optional(),
	}),
	z.strictObject({
		type: z.literal("expand"),
		step: z.int().positive(),
		confirmed: z.literal(true),
	}),
	z.strictObject({
		type: z.literal("walk"),
		creature: z.uuid(),
		x: coordinate,
		y: coordinate,
	}),
	z.strictObject({
		type: z.literal("deleteEgg"),
		egg: z.uuid(),
		confirmed: z.literal(true),
	}),
	z.strictObject({
		type: z.literal("incubate"),
		egg: z.uuid(),
		x: coordinate,
		y: coordinate,
	}),
	z.strictObject({
		type: z.literal("battle"),
		encounter: z.string().regex(/^[a-z]{1,24}$/),
		team: z.array(z.uuid()).min(1).max(3),
	}),
	z.strictObject({
		type: z.literal("research"),
		project: z.enum(["logistics", "engineering"]),
	}),
	z.strictObject({
		type: z.literal("levelUp"),
		target: z.int().min(2),
	}),
	z.strictObject({
		type: z.literal("evolve"),
		creature: z.uuid(),
		target: z.int().min(2),
	}),
	z.strictObject({
		type: z.literal("claim"),
		goal: z.string().regex(/^[a-z0-9_-]{1,40}$/),
	}),

	z.strictObject({
		type: z.literal("assign"),
		creature: z.uuid(),
		task: z
			.enum(["madeira", "pedra", "agua", "polen", "cristal", "transporte"])
			.nullable(),
	}),
	z.strictObject({ type: z.literal("trade"), day: z.int().nonnegative() }),
	z.strictObject({ type: z.literal("refine") }),
	z.strictObject({
		type: z.literal("move"),
		x: coordinate,
		y: coordinate,
		toX: coordinate,
		toY: coordinate,
	}),
	z.strictObject({ type: z.literal("upgrade"), x: coordinate, y: coordinate }),
	z.strictObject({ type: z.literal("remove"), x: coordinate, y: coordinate }),
	z.strictObject({
		type: z.literal("build"),
		building: z.enum([
			"casa",
			"deposito",
			"laboratorio",
			"torre",
			"posto",
			"ninho",
			"incubadora",
			"cabana",
		]),
		x: coordinate,
		y: coordinate,
	}),
	z.strictObject({
		type: z.literal("breed"),
		x: coordinate,
		y: coordinate,
		first: z.uuid(),
		second: z.uuid(),
	}),
	z.strictObject({
		type: z.literal("fuse"),
		consumeParents: z.literal(true),
		first: z.uuid(),
		second: z.uuid(),
	}),
]);
export type Action = z.infer<typeof action>;
const v = z.literal(version);
export const request = z.discriminatedUnion("type", [
	z.strictObject({
		v,
		type: z.literal("join"),
		name: z.string().trim().min(1).max(18),
		token: z.uuid().optional(),
	}),
	z.strictObject({
		v,
		type: z.literal("action"),
		commandId: z.int().positive(),
		action,
	}),
]);

const deal = z.discriminatedUnion("kind", [
	z.strictObject({
		kind: z.literal("list"),
		hours: z.int().positive(),
		egg: z.uuid(),
		price: z.int().positive(),
		fee: z.int().nonnegative(),
	}),
	z.strictObject({
		kind: z.literal("buy"),
		seller: z.uuid(),
		listing: z.uuid(),
		price: z.int().positive(),
	}),
	z.strictObject({ kind: z.literal("cancel"), listing: z.uuid() }),
]);
export type Deal = z.infer<typeof deal>;
const socialCommand = z.discriminatedUnion("kind", [
	z.strictObject({
		kind: z.enum(["block", "unblock"]),
		target: z.uuid().toLowerCase(),
	}),
	z.strictObject({ kind: z.literal("invite"), target: z.uuid() }),
	z.strictObject({
		kind: z.literal("friendVisit"),
		target: z.uuid(),
		link: z.uuid(),
		allow: z.boolean(),
	}),
	z.strictObject({
		kind: z.enum(["accept", "decline", "cancel", "remove"]),
		target: z.uuid(),
		link: z.uuid(),
	}),
	z.strictObject({ kind: z.literal("read"), through: z.uuid() }),
]);
export type SocialCommand = z.infer<typeof socialCommand>;
const email = z.string().trim().max(254).toLowerCase().pipe(z.email());
const linkToken = z.string().regex(/^[a-f0-9]{64}$/);
export const accountRequest = z.discriminatedUnion("type", [
	z.strictObject({ v, type: z.literal("setEmail"), email, password: z.string().min(12).max(128) }),
	z.strictObject({ v, type: z.literal("verifyEmail"), token: linkToken }),
	z.strictObject({ v, type: z.literal("forgotPassword"), email }),
	z.strictObject({ v, type: z.literal("resetPassword"), token: linkToken, password: z.string().min(12).max(128) }),
	z.strictObject({ v, type: z.literal("ranking") }),
	z.strictObject({
		v,
		type: z.literal("chat"),
		text: z
			.string()
			.trim()
			.min(1)
			.max(200)
			.regex(/^[^\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]+$/u)
			.regex(/[^\s\p{M}]/u),
	}),
	z.strictObject({
		v,
		type: z.literal("report"),
		target: z.uuid().toLowerCase(),
		messageId: z.uuid().optional(),
		reason: z.enum(["spam", "assedio", "ofensa", "outro"]),
	}),
	z.strictObject({
		v,
		type: z.literal("social"),
		commandId: z.int().positive(),
		command: socialCommand,
	}),
	z.strictObject({
		v,
		type: z.literal("market"),
		page: z.int().min(0).max(1000000),
	}),
	z.strictObject({
		v,
		type: z.literal("eggTrade"),
		commandId: z.int().positive(),
		deal,
	}),
	z.strictObject({
		v,
		type: z.literal("permission"),
		target: z.uuid(),
		allow: z.boolean(),
	}),
	z.strictObject({ v, type: z.literal("visit"), target: z.uuid() }),
	z.strictObject({
		v,
		type: z.enum(["register", "login"]),
		incremental: z.boolean().optional(),
		username: z
			.string()
			.trim()
			.toLowerCase()
			.regex(/^[a-z0-9_]{3,32}$/),
		password: z.string().min(12).max(128),
	}),
	z.strictObject({
		v,
		type: z.literal("resume"),
		incremental: z.boolean().optional(),
		token: z.string().regex(/^[a-f0-9]{64}$/),
	}),
	z.strictObject({ v, type: z.literal("sync") }),
	z.strictObject({ v, type: z.literal("logout") }),
	z.strictObject({
		v,
		type: z.literal("action"),
		commandId: z.int().positive(),
		action,
	}),
]);
