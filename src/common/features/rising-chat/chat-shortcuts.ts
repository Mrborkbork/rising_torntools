export const SHORTCUTS = [
	{ name: "bank", example: "/bank 5m", about: "Ask the bank for money" },
	{ name: "revive", example: "/revive", about: "Ask our revivers" },
	{ name: "hit", example: "/hit", about: "Open the best free target" },
	{ name: "balance", example: "/balance", about: "Your money in the vault" },
	{ name: "oc", example: "/oc", about: "Your crime and when it's ready" },
	{ name: "who", example: "/who", about: "Who's here and ready to hit" },
] as const;

export interface Shortcut {
	name: (typeof SHORTCUTS)[number]["name"] | null;
	typed: string;
	rest: string;
}

/** A message that is meant for us and not for the chat. The name is null when we don't know it, which is most often a typing mistake. */
export function readShortcut(message: string): Shortcut | null {
	const match = message.trim().match(/^\/([a-z]+)(?:\s+([\s\S]*))?$/i);
	if (!match) return null;

	const typed = match[1].toLowerCase();
	return { name: SHORTCUTS.find(({ name }) => name === typed)?.name ?? null, typed, rest: match[2]?.trim() ?? "" };
}

/** "5m for xanax" as the amount and the note. Null when it isn't clear how much is meant. */
export function readBankRequest(text: string): { amount: string; note: string } | null {
	const match = text.match(/^\$?(\d[\d,]*(?:\.\d+)?)\s*([kmb])?(?:\s+([\s\S]*))?$/i);
	if (!match) return null;

	const [, digits, unit = "", note = ""] = match;
	// "5 million" would otherwise ask for five dollars.
	if (!unit && Number(digits.replaceAll(",", "")) < 1000) return null;
	return { amount: digits + unit.toLowerCase(), note: note.trim().slice(0, 200) };
}
