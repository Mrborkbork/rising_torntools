import type { RisingHost, SiteAnswer, SitePath } from "@features/rising-shared/site";
import { RISING_SITE } from "@features/rising-shared/site";
import { isPDA } from "@userscripts/utils/script-utils";

export const RISING_PHONE_RELEASE = 11;
const LINK_KEY = "rising_link";
const TIMEOUT = 15_000;

export interface PhoneLink {
	token: string;
	name: string;
	/** Newest release on the faction site, as of the last check. */
	release: number;
	checkedAt: number;
}

// Torn PDA's own storage is kept apart per script. Its GM storage is the page's, which Torn and every other script can read.
const store = () => (isPDA() && typeof PDA_storage !== "undefined" ? PDA_storage : null);

export async function getPhoneLink(): Promise<PhoneLink | null> {
	return ((await (store()?.get<PhoneLink>(LINK_KEY) ?? GM.getValue<PhoneLink | null>(LINK_KEY, null))) as PhoneLink | null | undefined) ?? null;
}

export async function setPhoneLink(link: PhoneLink | null): Promise<void> {
	if (link) await (store()?.set(LINK_KEY, link) ?? GM.setValue(LINK_KEY, link));
	else await (store()?.delete(LINK_KEY) ?? GM.deleteValue(LINK_KEY));
}

/** Everything goes in the body of one POST, because some versions of Torn PDA drop a request's headers. */
function post(message: Record<string, unknown>): Promise<{ status: number; data: any }> {
	return new Promise((resolve, reject) => {
		const timer = setTimeout(() => reject(new Error("timeout")), TIMEOUT);
		const fail = () => {
			clearTimeout(timer);
			reject(new Error("unreachable"));
		};

		void GM.xmlHttpRequest({
			method: "POST",
			url: `${RISING_SITE}/api/extension/phone`,
			headers: { "Content-Type": "application/json" },
			data: JSON.stringify(message),
			timeout: TIMEOUT,
			onload: (response) => {
				clearTimeout(timer);
				try {
					resolve({ status: response.status, data: JSON.parse(response.responseText) });
				} catch {
					reject(new Error("unreadable"));
				}
			},
			onerror: fail,
			ontimeout: fail,
		});
	});
}

export async function askPhone(token: string, path: SitePath | "", body?: Record<string, unknown>): Promise<SiteAnswer<any> & { status?: number }> {
	try {
		const { status, data } = await post({ token, path, body, release: RISING_PHONE_RELEASE });
		if (status >= 200 && status < 300) return { ok: true, data };

		return { ok: false, status, error: typeof data?.error === "string" ? data.error : "The faction site had a problem. Try again in a moment." };
	} catch {
		return { ok: false, error: "Couldn't reach the faction site. Try again in a moment." };
	}
}

export async function copyOnPhone(text: string): Promise<void> {
	if (isPDA()) await window.flutter_inappwebview.callHandler("copyToClipboard", text);
	else await navigator.clipboard.writeText(text);
}

export const PhoneHost: RisingHost = {
	async ask(path, body) {
		const link = await getPhoneLink();
		if (!link) return { ok: false, error: "This phone isn't linked to the faction site." };

		const answer = await askPhone(link.token, path, body);
		// Only a clear refusal unlinks. The box to paste a code comes back on the next page.
		if (!answer.ok && answer.status === 401) {
			await setPhoneLink(null);
			return { ok: false, error: "This phone is no longer linked to the faction site." };
		}
		return answer;
	},
	copy: copyOnPhone,
	async updateNotice() {
		const link = await getPhoneLink();
		return link && link.release > RISING_PHONE_RELEASE
			? { text: "A new version of this script is ready. Open it in Torn PDA's user scripts and press Check for Update", action: "How to update" }
			: null;
	},
	// Torn PDA stops the page as soon as you leave it, so there is never anything to alert about.
	mention: () => undefined,
	device: () => (isPDA() ? "Torn PDA" : "Userscript"),
};
