import type { ChatMember } from "@features/rising-shared/site";

const MINUTE = 60_000;
/** Someone who spoke this recently is here, whatever the last member check said. */
const JUST_SPOKE = 5 * MINUTE;
/** Older than this, a member check says too little about who is online now. */
const TOO_OLD = 30 * MINUTE;

export type Presence = "online" | "idle" | "offline" | "unknown";
export type Place = "travel" | "hospital" | "jail" | null;

export function presenceOf(member: ChatMember, now: number, checkedAt: number | null, spokeAt: number | null): Presence {
	if (spokeAt !== null && now - spokeAt < JUST_SPOKE && spokeAt >= (checkedAt ?? 0)) return "online";
	if (checkedAt === null || now - checkedAt > TOO_OLD) return "unknown";
	return member.status.toLowerCase() as Presence;
}

export function placeOf(state: string): Place {
	if (/travel|abroad/i.test(state)) return "travel";
	if (/hospital/i.test(state)) return "hospital";
	if (/jail/i.test(state)) return "jail";
	return null;
}

const ORDER: Record<Presence, number> = { online: 0, idle: 1, offline: 2, unknown: 3 };

export const byPresence = <T extends { name: string; presence: Presence }>(a: T, b: T) =>
	ORDER[a.presence] - ORDER[b.presence] || a.name.toLowerCase().localeCompare(b.name.toLowerCase());

/** The unfinished "@name" just before the cursor, if there is one. An email address isn't one. */
export function typedMention(beforeCursor: string): { start: number; typed: string } | null {
	const match = beforeCursor.match(/(?:^|[^\w@-])@([\w-]*)$/);
	return match ? { start: beforeCursor.length - match[1].length - 1, typed: match[1] } : null;
}

export const suggest = <T extends { name: string; presence: Presence }>(members: T[], typed: string, limit = 7): T[] =>
	members
		.filter(({ name }) => name.toLowerCase().startsWith(typed.toLowerCase()))
		.sort(byPresence)
		.slice(0, limit);

/** Whether the message says this name as a word of its own, with or without an @. */
export function mentions(text: string, name: string): boolean {
	const escaped = name.replaceAll(/[^\w]/g, "\\$&");
	return !!name && new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`, "i").test(text);
}

/** Short enough to remember which mentions were dismissed without keeping what was said. */
export function messageId(...parts: (string | number | null)[]): number {
	let hash = 5381;
	for (const char of parts.join("\n")) hash = ((hash * 33) ^ char.codePointAt(0)!) >>> 0;
	return hash;
}

/** Torn's own clock. Torn already writes the day above the messages. */
export const tornTime = (at: number): string => new Date(at).toISOString().slice(11, 16);

export function duration(millis: number): string {
	const minutes = Math.max(1, Math.round(millis / MINUTE));
	if (minutes < 60) return `${minutes}m`;
	const hours = Math.floor(minutes / 60);
	return hours < 24 ? `${hours}h ${minutes % 60}m` : `${Math.floor(hours / 24)}d ${hours % 24}h`;
}

export function ago(at: number, now: number): string {
	const minutes = Math.max(0, Math.floor((now - at) / MINUTE));
	if (minutes < 1) return "just now";
	if (minutes < 60) return `${minutes}m ago`;
	if (minutes < 60 * 24) return `${Math.floor(minutes / 60)}h ago`;
	return `${Math.floor(minutes / 60 / 24)}d ago`;
}
