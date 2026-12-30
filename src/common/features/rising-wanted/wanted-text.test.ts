import { describe, expect, test } from "bun:test";
import { wantedLine } from "./wanted-text";

const base = { id: 1, name: "X", severity: "banned", severityText: "Banned", reason: "Took from the armory", summary: "", owed: "" };

describe("wantedLine", () => {
	test("says what the entry means", () => {
		expect(wantedLine(base)).toBe("Banned from The Rising: Took from the armory.");
		expect(wantedLine({ ...base, severity: "never", owed: "$1,500,000" })).toBe("Banned from The Rising for good: Took from the armory. Owes $1,500,000.");
		expect(wantedLine({ ...base, severity: "warned" })).toBe("On the faction's watch list: Took from the armory.");
	});
});
