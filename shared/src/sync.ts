type Snapshot = {
	revision: string;
	player: { id: string; nextCommand: number };
};
type Patch = {
	id: string;
	from: string;
	revision: string;
	changes: Record<string, unknown>;
};

export function difference(previous: Snapshot, current: Snapshot): Patch {
	const before: Record<string, unknown> = { ...previous.player };
	const changes = Object.fromEntries(
		Object.entries(current.player).filter(
			([key, value]) => JSON.stringify(before[key]) !== JSON.stringify(value),
		),
	);
	return {
		id: current.player.id,
		from: previous.revision,
		revision: current.revision,
		changes,
	};
}

export function merge(previous: Snapshot, patch: Patch) {
	if (patch.id !== previous.player.id) return null;
	if (BigInt(patch.revision) <= BigInt(previous.revision)) return previous;
	if (patch.from !== previous.revision) return null;
	return {
		revision: patch.revision,
		player: { ...previous.player, ...patch.changes },
	};
}
