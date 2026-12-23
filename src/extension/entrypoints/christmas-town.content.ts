import type { Database } from "@common/utilities/storage/database";
import { isLinkedMember } from "@/membership/membership-storage";

/**
 * Switches on the Christmas Town helper, `public/rising/ct-helper.js`. The helper runs in the page itself to see Torn's map and
 * minigame responses, so it can't read the extension storage and waits for this flag.
 */
// noinspection JSUnusedGlobalSymbols
export default defineContentScript({
	matches: ["https://www.torn.com/christmas_town.php*"],

	runAt: "document_start",

	async main() {
		const [isMember, { settings }] = await Promise.all([isLinkedMember(), browser.storage.local.get("settings") as Promise<Partial<Database>>]);
		if (!isMember || settings?.pages?.christmasTown?.helper === false) return;

		document.documentElement.dataset.risingCt = "on";
	},
});
