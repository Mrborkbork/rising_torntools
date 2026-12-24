import { isMuteActive } from "@common/utilities/notification-mute";
import { settings } from "@common/utilities/storage/database";
import { TO_MILLIS } from "@common/utilities/utilities";
import type { Waiting } from "@features/rising-shared/site";
import { browser } from "wxt/browser";
import { getDeskAlerts } from "@/membership/desk-alerts";
import type { DeskWatch } from "@/membership/desk-alerts";
import { askFactionSite } from "@/membership/faction-site";

export const DESK_NOTIFICATION_PREFIX = "rising-desk-";
const WATCH_KEY = "risingDeskWatch";

/** Bankers are asked for once a minute. Everyone else once an hour, in case they become one. */
const EVERY = { banker: TO_MILLIS.MINUTES, other: TO_MILLIS.HOURS };

export async function notifyBankRequests(): Promise<void> {
	if (!settings.pages.rising.deskAlerts || !settings.notifications.types.global) return;

	const watch = (await browser.storage.local.get(WATCH_KEY))[WATCH_KEY] as DeskWatch | undefined;
	// A few seconds of slack, so the half-minute alarm doesn't just miss the moment.
	if (watch && Date.now() - watch.checkedAt < (watch.banker ? EVERY.banker : EVERY.other) - TO_MILLIS.SECONDS * 5) return;

	const answer = await askFactionSite("desk/waiting");
	if (!answer.ok) return;

	const { next, alerts } = getDeskAlerts(watch, answer.data as Waiting, Date.now());
	await browser.storage.local.set({ [WATCH_KEY]: next });
	if (isMuteActive(settings.notifications.mutedUntil)) return;

	for (const { id, message } of alerts) {
		await browser.notifications.create(`${DESK_NOTIFICATION_PREFIX}${id}`, {
			type: "basic",
			iconUrl: browser.runtime.getURL("/images/icon_128.png"),
			title: "The Rising - Bank request",
			message,
		});
	}
}
