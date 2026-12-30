import { isMuteActive } from "@common/utilities/notification-mute";
import { settings } from "@common/utilities/storage/database";
import { TO_MILLIS } from "@common/utilities/utilities";
import type { MarketSummary } from "@features/rising-shared/site";
import { browser } from "wxt/browser";
import { askFactionSite } from "@/membership/faction-site";
import { getMarketAlerts } from "@/membership/market-alerts";
import type { MarketWatch } from "@/membership/market-alerts";

export const MARKET_NOTIFICATION_PREFIX = "rising-market-";
const WATCH_KEY = "risingMarketWatch";
const EVERY = TO_MILLIS.MINUTES * 2;

export async function notifyMarket(): Promise<void> {
	if (!settings.pages.rising.marketAlerts || !settings.notifications.types.global) return;

	const watch = (await browser.storage.local.get(WATCH_KEY))[WATCH_KEY] as MarketWatch | undefined;
	if (watch && Date.now() - watch.checkedAt < EVERY - TO_MILLIS.SECONDS * 5) return;

	const answer = await askFactionSite("market");
	if (!answer.ok) return;

	const { next, alerts } = getMarketAlerts(watch, answer.data as MarketSummary, Date.now());
	await browser.storage.local.set({ [WATCH_KEY]: next });
	if (isMuteActive(settings.notifications.mutedUntil)) return;

	for (const { id, message } of alerts) {
		await browser.notifications.create(`${MARKET_NOTIFICATION_PREFIX}${id}`, {
			type: "basic",
			iconUrl: browser.runtime.getURL("/images/icon_128.png"),
			title: "The Rising - Market",
			message,
		});
	}
}
