import { api } from "@common/utilities/storage/database";

/** Takes the player's Torn API key out of a text, in case an error quotes it. */
export function hideKey(text: string): string {
	const key = api?.torn?.key;
	return key ? text.replaceAll(key, "[hidden]") : text;
}
