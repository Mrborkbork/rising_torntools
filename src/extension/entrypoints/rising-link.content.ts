import { askMembership, hasAccess } from "@/membership/membership";
import { getMembershipLink, onMembershipChange, setMembershipLink } from "@/membership/membership-storage";

/** Talks to the "Browser extension" page of the faction site, which hands over the link token of the signed-in member. */
// noinspection JSUnusedGlobalSymbols
export default defineContentScript({
	matches: ["https://web-production-91e0d.up.railway.app/extension*"],

	runAt: "document_end",

	main() {
		const reply = (message: Record<string, unknown>) => window.postMessage({ source: "rising-extension", ...message }, location.origin);

		async function announce() {
			const link = await getMembershipLink();

			reply({ type: "status", version: browser.runtime.getManifest().version, linkedAs: hasAccess(link, Date.now()) ? link!.name : null });
		}

		async function link(token: string) {
			const answer = await askMembership(token);
			if (answer.type !== "member") {
				reply({ type: "failed", reason: answer.type });
				return;
			}

			const now = Date.now();
			await setMembershipLink({ token, id: answer.id, name: answer.name, release: answer.release, confirmedAt: now, attemptedAt: now });
		}

		window.addEventListener("message", (event) => {
			if (event.source !== window || event.origin !== location.origin || event.data?.source !== "rising-site") return;

			if (event.data.type === "hello") void announce();
			else if (event.data.type === "link" && typeof event.data.token === "string") void link(event.data.token);
			else if (event.data.type === "unlink") void setMembershipLink(null);
		});
		onMembershipChange(() => void announce());

		void announce();
	},
});
