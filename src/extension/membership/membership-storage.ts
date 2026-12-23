import { browser } from "wxt/browser";
import { applyAnswer, askMembership, hasAccess, isCheckDue, isUpdateAvailable } from "./membership";
import type { MembershipLink } from "./membership";

/** Kept outside the database, so the token never ends up in an export. */
export const MEMBERSHIP_KEY = "risingLink";

export async function getMembershipLink(): Promise<MembershipLink | null> {
	return ((await browser.storage.local.get(MEMBERSHIP_KEY))[MEMBERSHIP_KEY] as MembershipLink | undefined) ?? null;
}

export async function setMembershipLink(link: MembershipLink | null): Promise<void> {
	if (link) await browser.storage.local.set({ [MEMBERSHIP_KEY]: link });
	else await browser.storage.local.remove(MEMBERSHIP_KEY);
}

export async function isLinkedMember(): Promise<boolean> {
	return hasAccess(await getMembershipLink(), Date.now());
}

export function onMembershipChange(callback: (link: MembershipLink | null) => void): () => void {
	const listener = (changes: Record<string, { newValue?: unknown }>, area: string) => {
		if (area !== "local" || !(MEMBERSHIP_KEY in changes)) return;

		callback((changes[MEMBERSHIP_KEY].newValue as MembershipLink | undefined) ?? null);
	};
	browser.storage.onChanged.addListener(listener);

	return () => browser.storage.onChanged.removeListener(listener);
}

/** Store installs update by themselves (the store adds `update_url`), so only the zip needs a reminder. */
export function needsManualUpdate(link: MembershipLink | null): boolean {
	return !browser.runtime.getManifest().update_url && isUpdateAvailable(link);
}

/** Re-checks the membership with the faction site when that's due. Returns whether the extension may be used. */
export async function refreshMembership(): Promise<boolean> {
	const link = await getMembershipLink();
	if (!link) return false;
	if (!isCheckDue(link, Date.now())) return hasAccess(link, Date.now());

	const answer = await askMembership(link.token);

	// The player may have linked again or unlinked while we were waiting for the answer.
	const current = await getMembershipLink();
	if (current?.token !== link.token) return hasAccess(current, Date.now());

	const updated = applyAnswer(link, answer, Date.now());
	await setMembershipLink(updated);

	return hasAccess(updated, Date.now());
}
