/** Errors seen on this page, for a problem report. Nothing leaves the page until the player sends one. */
const seen: string[] = [];
const KEEP = 10;

export function describeError(info: unknown, error: unknown): string {
	const what = Array.isArray(info) ? info.join(" ") : String(info);
	if (error instanceof Error)
		return `${what} ${error.stack?.includes(error.message) ? error.stack : `${error.name}: ${error.message}\n${error.stack ?? ""}`}`.trim().slice(0, 1200);
	if (error && typeof error === "object" && "message" in error) return `${what} ${String(error.message)}`.trim().slice(0, 1200);

	return `${what} ${typeof error === "string" ? error : (JSON.stringify(error) ?? "")}`.trim().slice(0, 1200);
}

export function noteProblem(info: unknown, error: unknown): void {
	const text = describeError(info, error);
	if (seen.length < KEEP && !seen.includes(text)) seen.push(text);
}

export const seenProblems = (): string[] => [...seen];
