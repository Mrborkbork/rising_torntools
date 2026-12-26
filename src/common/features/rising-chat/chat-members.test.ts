import { describe, expect, test } from "bun:test";
import { ago, duration, mentions, messageId, placeOf, presenceOf, suggest, tornTime, typedMention } from "./chat-members";

const NOW = Date.UTC(2026, 11, 25, 18, 30);
const member = { id: 1, name: "Merlin", position: null, status: "Offline" as const, seen: null, state: "Okay", about: null };

describe("faction chat", () => {
	test("goes by the last check, unless someone has just spoken or the check is old", () => {
		expect(presenceOf(member, NOW, NOW - 60_000, null)).toBe("offline");
		expect(presenceOf(member, NOW, NOW - 60_000, NOW - 30_000)).toBe("online");
		expect(presenceOf(member, NOW, NOW - 60_000, NOW - 120_000)).toBe("offline");
		expect(presenceOf(member, NOW, NOW - 31 * 60_000, null)).toBe("unknown");
		expect(presenceOf(member, NOW, null, null)).toBe("unknown");
	});
	test("reads where someone is", () => {
		expect(["Okay", "Traveling", "Abroad", "Hospital", "Jail"].map(placeOf)).toEqual([null, "travel", "travel", "hospital", "jail"]);
	});
	test("finds the name being typed", () => {
		expect(typedMention("hey @Mer")).toEqual({ start: 4, typed: "Mer" });
		expect(typedMention("@")).toEqual({ start: 0, typed: "" });
		expect(typedMention("me@mail")).toBeNull();
		expect(typedMention("@Merlin hello")).toBeNull();
	});
	test("suggests whoever is here first", () => {
		const people = [
			{ name: "Mercy", presence: "offline" as const },
			{ name: "merlin", presence: "online" as const },
			{ name: "Kestrel", presence: "online" as const },
		];
		expect(suggest(people, "MER").map((p) => p.name)).toEqual(["merlin", "Mercy"]);
	});
	test("only counts a whole name", () => {
		for (const text of ["@Max can you", "thanks max!", "MAX", "(Max)"]) expect(mentions(text, "Max")).toBe(true);
		for (const text of ["maximum", "Max-Power is on", "climax", "_max"]) expect(mentions(text, "Max")).toBe(false);
		expect(mentions("hi A-B_c.", "A-B_c")).toBe(true);
	});
	test("tells messages apart", () => {
		expect(messageId(1, "a", "hi")).toBe(messageId(1, "a", "hi"));
		expect(messageId(1, "a", "hi")).not.toBe(messageId(2, "a", "hi"));
	});
	test("writes times the short way", () => {
		expect([0.2, 59, 200, 60 * 50].map((minutes) => duration(minutes * 60_000))).toEqual(["1m", "59m", "3h 20m", "2d 2h"]);
		expect(tornTime(NOW - 60_000)).toBe("18:29");
		expect([0, 5, 125, 60 * 50].map((minutes) => ago(NOW - minutes * 60_000, NOW))).toEqual(["just now", "5m ago", "2h ago", "2d ago"]);
	});
});
