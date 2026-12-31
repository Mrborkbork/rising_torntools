import { describe, expect, test } from "bun:test";
import type { AddictionAdvice } from "@features/rising-shared/site";
import { addictionText, addictionTitle } from "./addiction-text";

const base: AddictionAdvice = { known: true, ap: 120.4, level: "watch", risk: 155, xanaxLeft: 1, daysToClear: 0, calibrated: false, updatedAt: null };

describe("addiction text", () => {
	test("rounds the estimate", () => expect(addictionText(base)).toBe("120 of 155"));
	test("explains how close you are", () => expect(addictionTitle(base)).toContain("1 more Xanax"));
	test("says how long to clear", () => expect(addictionTitle({ ...base, level: "risk", daysToClear: 2 })).toContain("2 day"));
});
