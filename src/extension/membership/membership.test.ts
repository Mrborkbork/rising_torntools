import { describe, expect, test } from "bun:test";
import { applyAnswer, hasAccess, isCheckDue, isUpdateAvailable, readAnswer } from "./membership";
import type { MembershipLink } from "./membership";
import { RISING_RELEASE } from "./release";

const HOUR = 60 * 60 * 1000;
const NOW = 1_800_000_000_000;
const link = (hoursAgo: number, attemptedHoursAgo = hoursAgo): MembershipLink => ({
	token: "token",
	id: 1,
	name: "Darrow",
	confirmedAt: NOW - hoursAgo * HOUR,
	attemptedAt: NOW - attemptedHoursAgo * HOUR,
});

describe("hasAccess", () => {
	test("is closed without a link", () => expect(hasAccess(null, NOW)).toBe(false));
	test("is open for a confirmed member", () => expect(hasAccess(link(1), NOW)).toBe(true));
	test("survives a short outage of the faction site", () => expect(hasAccess(link(71), NOW)).toBe(true));
	test("closes once the last answer is three days old", () => expect(hasAccess(link(72), NOW)).toBe(false));
});

describe("isCheckDue", () => {
	test("waits an hour after a confirmation", () => {
		expect(isCheckDue(link(0.9), NOW)).toBe(false);
		expect(isCheckDue(link(1), NOW)).toBe(true);
	});
	test("waits five minutes after a failed attempt", () => {
		expect(isCheckDue(link(2, 0.05), NOW)).toBe(false);
		expect(isCheckDue(link(2, 0.1), NOW)).toBe(true);
	});
});

describe("readAnswer", () => {
	test("accepts a member", () => expect(readAnswer(200, { id: 1, name: "Darrow" })).toEqual({ type: "member", id: 1, name: "Darrow" }));
	test("treats 401 and 403 as a refusal", () => {
		expect(readAnswer(401, null)).toEqual({ type: "rejected" });
		expect(readAnswer(403, null)).toEqual({ type: "rejected" });
	});
	test("treats anything else as an outage", () => {
		expect(readAnswer(502, null)).toEqual({ type: "unreachable" });
		expect(readAnswer(404, null)).toEqual({ type: "unreachable" });
		expect(readAnswer(200, "<html>")).toEqual({ type: "unreachable" });
		expect(readAnswer(200, {})).toEqual({ type: "unreachable" });
	});
});

describe("applyAnswer", () => {
	test("removes the link after a refusal", () => expect(applyAnswer(link(1), { type: "rejected" }, NOW)).toBeNull());
	test("keeps the last confirmation during an outage", () => {
		expect(applyAnswer(link(5), { type: "unreachable" }, NOW)).toEqual({ ...link(5), attemptedAt: NOW });
	});
	test("renews the confirmation and the name", () => {
		expect(applyAnswer(link(5), { type: "member", id: 1, name: "Reaper", release: 7 }, NOW)).toEqual({
			token: "token",
			id: 1,
			name: "Reaper",
			release: 7,
			confirmedAt: NOW,
			attemptedAt: NOW,
		});
	});
});

test("isUpdateAvailable compares with our own release", () => {
	expect(isUpdateAvailable(null)).toBe(false);
	expect(isUpdateAvailable(link(1))).toBe(false);
	expect(isUpdateAvailable({ ...link(1), release: RISING_RELEASE })).toBe(false);
	expect(isUpdateAvailable({ ...link(1), release: RISING_RELEASE + 1 })).toBe(true);
});
