import { z } from "zod";
import { version } from "./version.js";
export const size = 14;
const coordinate = z
	.int()
	.min(0)
	.max(size - 1);
const action = z.discriminatedUnion("type", [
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
		task: z.enum(["madeira", "pedra", "agua", "polen","cristal"]).nullable(),
	}),
	z.strictObject({ type: z.literal("trade"), day: z.int().nonnegative() }),
	z.strictObject({ type: z.literal("refine") }),
	z.strictObject({ type: z.literal("collect") }),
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
		building: z.enum(["casa", "deposito", "laboratorio", "torre"]),
		x: coordinate,
		y: coordinate,
	}),
	z.strictObject({
		type: z.enum(["fuse", "breed"]),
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

export const accountRequest = z.discriminatedUnion("type", [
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
