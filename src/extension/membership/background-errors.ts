import { hideKey } from "@features/rising-shared/hide-key";
import { browser } from "wxt/browser";

const KEY = "risingErrors";
const KEEP = 5;

/** Keeps the last few errors of the background, in case the player reports a problem. They stay in the browser until then. */
export async function rememberError(info: string, error: unknown): Promise<void> {
	const text = error instanceof Error ? (error.stack ?? error.message) : typeof error === "object" ? JSON.stringify(error) : String(error);
	await browser.storage.local.set({
		[KEY]: [...(await recentErrors()), `Background, ${new Date().toISOString()}, ${info}: ${hideKey(text)}`.slice(0, 800)].slice(-KEEP),
	});
}

export async function recentErrors(): Promise<string[]> {
	return ((await browser.storage.local.get(KEY))[KEY] as string[] | undefined) ?? [];
}
