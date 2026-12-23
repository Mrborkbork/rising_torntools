import { browser } from "wxt/browser";
import { isUpdateAvailable } from "@/membership/membership";
import { getMembershipLink, setMembershipLink } from "@/membership/membership-storage";

export const UPDATE_NOTIFICATION_ID = "rising-update";

/** Tells the player once about each new release. After that the Rising box keeps reminding them. */
export async function notifyUpdate(): Promise<void> {
	const link = await getMembershipLink();
	if (!link || !isUpdateAvailable(link) || link.notifiedRelease === link.release) return;

	await setMembershipLink({ ...link, notifiedRelease: link.release });
	await browser.notifications.create(UPDATE_NOTIFICATION_ID, {
		type: "basic",
		iconUrl: browser.runtime.getURL("/images/icon_128.png"),
		title: "The Rising: new version ready",
		message: "Click to download it from the faction site. You stay linked.",
	});
}
