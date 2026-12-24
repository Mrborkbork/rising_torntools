import { TO_MILLIS } from "@common/utilities/utilities";
import { RISING_SITE } from "./membership";
import { getMembershipLink, setMembershipLink } from "./membership-storage";

export type SitePath = "live" | "needs" | "next" | "bank" | "desk" | "desk/waiting";
export type SiteAnswer<T> = { ok: true; data: T } | { ok: false; error: string };

export interface LiveState {
	chain: { title: string; hits: number | null; maxLength: number | null; timeout: number | null; checkedAt: string | null; startsAt: string | null } | null;
	war: { enemy: string; ours: number; theirs: number; target: number | null; startsAt: string; live: boolean } | null;
}

export interface Need {
	id: string;
	tone: "bad" | "warn" | "info";
	text: string;
	href: string;
	action: string;
}

export interface BankSummary {
	balance: number | null;
	pending: { id: number; text: string }[];
	message?: string;
}

export interface DeskRequest {
	id: number;
	memberId: number;
	name: string;
	kind: "money" | "item";
	text: string;
	amount: number | null;
	note: string | null;
	at: string;
	balance: number | null;
	over: boolean;
}

export interface Desk {
	banker: true;
	requests: DeskRequest[];
	vault: { money: number | null; held: number; updatedAt: string | null; balances: { id: number; name: string; money: number }[] };
	message?: string;
}

export interface Waiting {
	banker: boolean;
	waiting: { id: number; name: string; text: string }[];
}

/** Tabs share these answers, so ten open Torn tabs ask the faction site as often as one. */
const SHARED_FOR: Partial<Record<SitePath, number>> = { live: TO_MILLIS.SECONDS * 15, needs: TO_MILLIS.MINUTES };
const shared = new Map<SitePath, { at: number; answer: Promise<SiteAnswer<unknown>> }>();

/** Background only: content scripts can't reach the faction site, and the link token stays out of the Torn page. */
export function askFactionSite(path: SitePath, body?: Record<string, unknown>): Promise<SiteAnswer<unknown>> {
	const lifetime = body ? undefined : SHARED_FOR[path];
	if (!lifetime) return request(path, body);

	const recent = shared.get(path);
	if (recent && Date.now() - recent.at < lifetime) return recent.answer;

	const answer = request(path);
	shared.set(path, { at: Date.now(), answer });
	return answer;
}

async function request(path: SitePath, body?: Record<string, unknown>): Promise<SiteAnswer<unknown>> {
	const link = await getMembershipLink();
	if (!link) return { ok: false, error: "This browser isn't linked to the faction site." };

	try {
		const response = await fetch(`${RISING_SITE}/api/extension/${path}`, {
			method: body ? "POST" : "GET",
			headers: { Authorization: `Bearer ${link.token}`, ...(body && { "Content-Type": "application/json" }) },
			body: body && JSON.stringify(body),
			credentials: "omit",
			cache: "no-store",
			signal: AbortSignal.timeout(TO_MILLIS.SECONDS * 15),
		});

		if (response.status === 401) {
			if ((await getMembershipLink())?.token === link.token) await setMembershipLink(null);
			return { ok: false, error: "This browser is no longer linked to the faction site." };
		}

		const data = await response.json();
		if (response.ok) return { ok: true, data };

		return { ok: false, error: typeof data?.error === "string" ? data.error : "The faction site had a problem. Try again in a moment." };
	} catch {
		return { ok: false, error: "Couldn't reach the faction site. Try again in a moment." };
	}
}
