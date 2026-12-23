import { TO_MILLIS } from "@common/utilities/utilities";

export const RISING_SITE = "https://web-production-91e0d.up.railway.app";
export const RISING_LINK_PAGE = `${RISING_SITE}/extension`;
const MEMBERSHIP_ENDPOINT = `${RISING_SITE}/api/extension`;

/** How often the background asks the faction site whether this player is still a member. */
const CHECK_INTERVAL = TO_MILLIS.HOURS;
/** Wait between attempts while the faction site can't be reached. */
const RETRY_INTERVAL = TO_MILLIS.MINUTES * 5;
/** How long the last confirmed answer stays good while the faction site can't be reached. */
const OFFLINE_GRACE = TO_MILLIS.DAYS * 3;

export interface MembershipLink {
	token: string;
	id: number;
	name: string;
	/** Last time the faction site confirmed the membership. */
	confirmedAt: number;
	/** Last time we asked, whether or not we got an answer. */
	attemptedAt: number;
}

export type MembershipAnswer = { type: "member"; id: number; name: string } | { type: "rejected" } | { type: "unreachable" };

export function hasAccess(link: MembershipLink | null, now: number): boolean {
	return !!link && now - link.confirmedAt < OFFLINE_GRACE;
}

export function isCheckDue(link: MembershipLink, now: number): boolean {
	return now - link.confirmedAt >= CHECK_INTERVAL && now - link.attemptedAt >= RETRY_INTERVAL;
}

/** Only an explicit refusal unlinks; an outage or a deploy of the faction site must not lock members out. */
export function readAnswer(status: number, body: unknown): MembershipAnswer {
	if (status === 401 || status === 403) return { type: "rejected" };
	if (status !== 200 || !body || typeof body !== "object") return { type: "unreachable" };

	const { id, name } = body as { id?: unknown; name?: unknown };
	if (typeof id !== "number" || typeof name !== "string") return { type: "unreachable" };

	return { type: "member", id, name };
}

export function applyAnswer(link: MembershipLink, answer: MembershipAnswer, now: number): MembershipLink | null {
	if (answer.type === "rejected") return null;
	if (answer.type === "unreachable") return { ...link, attemptedAt: now };

	return { ...link, id: answer.id, name: answer.name, confirmedAt: now, attemptedAt: now };
}

export async function askMembership(token: string): Promise<MembershipAnswer> {
	try {
		const response = await fetch(MEMBERSHIP_ENDPOINT, {
			headers: { Authorization: `Bearer ${token}` },
			credentials: "omit",
			cache: "no-store",
			signal: AbortSignal.timeout(TO_MILLIS.SECONDS * 15),
		});

		return readAnswer(response.status, await response.json().catch(() => null));
	} catch {
		return { type: "unreachable" };
	}
}
