import { isMuteActive } from "@common/utilities/notification-mute";
import { settings } from "@common/utilities/storage/database";
import { TO_MILLIS } from "@common/utilities/utilities";
import { browser } from "wxt/browser";
import type { Browser } from "wxt/browser";
import { MENTION_MESSAGE } from "@/membership/mention-message";

const PREFIX = "rising-mention-";
/** Long enough for another tab, where the player is reading the same chat, to say so. */
const WAIT = TO_MILLIS.SECONDS * 2;

/** Mentions that were seen or already alerted about. Every open Torn tab reports the same ones. */
const handled = new Set<number>();

export function onMentionMessage(message: any, sender: Browser.runtime.MessageSender) {
	if (message?.type !== MENTION_MESSAGE || sender.id !== browser.runtime.id || !sender.tab?.id) return;

	const { id, data } = message as { id: number; data: { text: string; seen: boolean } };
	if (data.seen) handled.add(id);
	else void alertLater(id, data.text, sender.tab.id);
}

async function alertLater(id: number, text: string, tabId: number) {
	await new Promise((resolve) => setTimeout(resolve, WAIT));
	if (handled.has(id)) return;
	handled.add(id);
	if (!settings.notifications.types.global || isMuteActive(settings.notifications.mutedUntil)) return;

	await browser.notifications.create(`${PREFIX}${tabId}-${id}`, {
		type: "basic",
		iconUrl: browser.runtime.getURL("/images/icon_128.png"),
		title: "The Rising - You were mentioned",
		message: text,
	});
}

/** Goes back to the tab with the chat. */
export function openMention(notificationId: string): boolean {
	if (!notificationId.startsWith(PREFIX)) return false;

	const tabId = Number(notificationId.slice(PREFIX.length).split("-")[0]);
	void showTab(tabId).catch(() => browser.tabs.create({ url: "https://www.torn.com/" }));
	void browser.notifications.clear(notificationId);
	return true;
}

async function showTab(tabId: number) {
	const tab = await browser.tabs.update(tabId, { active: true });
	if (tab) await browser.windows.update(tab.windowId, { focused: true });
}
