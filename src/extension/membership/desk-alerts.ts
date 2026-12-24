import type { Waiting } from "@features/rising-shared/site";

export interface DeskWatch {
	banker: boolean;
	checkedAt: number;
	/** The newest request this browser has seen. */
	lastId: number;
}

/** Which waiting requests are new to this browser. The first look only takes note, so old requests don't all ring at once. */
export function getDeskAlerts(
	watch: DeskWatch | undefined,
	{ banker, waiting }: Waiting,
	now: number,
): { next: DeskWatch; alerts: { id: number; message: string }[] } {
	const newest = Math.max(watch?.lastId ?? 0, ...waiting.map(({ id }) => id));
	const next = { banker, checkedAt: now, lastId: newest };
	if (!watch?.banker) return { next, alerts: [] };

	const fresh = waiting.filter(({ id }) => id > watch.lastId);
	if (fresh.length > 3) return { next, alerts: [{ id: newest, message: `${fresh.length} new requests are waiting for a banker.` }] };

	return { next, alerts: fresh.map(({ id, name, text }) => ({ id, message: `${name} asked for ${text}.` })) };
}
