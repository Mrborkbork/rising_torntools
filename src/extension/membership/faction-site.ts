import { TO_MILLIS } from "@common/utilities/utilities";
import { RISING_SITE } from "@features/rising-shared/site";
import type { SiteAnswer, SitePath } from "@features/rising-shared/site";
import { recentErrors } from "./background-errors";
import { getMembershipLink, setMembershipLink } from "./membership-storage";
import { RISING_RELEASE } from "./release";

/** Tabs share these answers, so ten open Torn tabs ask the faction site as often as one. */
const SHARED_FOR: Partial<Record<SitePath, number>> = {
	live: TO_MILLIS.SECONDS * 15,
	needs: TO_MILLIS.MINUTES,
	attention: TO_MILLIS.MINUTES,
	crime: TO_MILLIS.SECONDS * 30,
	standing: TO_MILLIS.MINUTES * 2,
	stocks: TO_MILLIS.MINUTES * 5,
	travel: TO_MILLIS.MINUTES * 2,
	addiction: TO_MILLIS.MINUTES * 5,
	roster: TO_MILLIS.SECONDS * 50,
	events: TO_MILLIS.MINUTES * 4,
};
const shared = new Map<SitePath, { at: number; answer: Promise<SiteAnswer<unknown>> }>();

/** Background only: content scripts can't reach the faction site, and the link token stays out of the Torn page. */
export function askFactionSite(path: SitePath, body?: Record<string, unknown>): Promise<SiteAnswer<unknown>> {
	// Errors in the background never show on a page, so they travel with the report.
	if (path === "problem" && body)
		return recentErrors().then((errors) => request(path, { ...body, details: [body.details, ...errors].filter(Boolean).join("\n\n") }));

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
			headers: { Authorization: `Bearer ${link.token}`, "X-Rising-Release": String(RISING_RELEASE), ...(body && { "Content-Type": "application/json" }) },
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
