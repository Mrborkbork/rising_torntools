import { describe, expect, test } from "bun:test";
import { describeError, noteProblem, seenProblems } from "./problem-log";

describe("problem log", () => {
	test("keeps the message and where it happened", () => {
		const text = describeError(["Failed", "to start"], new TypeError("no money"));
		expect(text).toStartWith("Failed to start TypeError: no money");
		expect(text).toContain("problem-log.test");
	});
	test("copes with anything that can be thrown", () => {
		expect(describeError("A", "text")).toBe("A text");
		expect(describeError("A", undefined)).toBe("A");
		expect(describeError("A", { code: 5 })).toBe('A {"code":5}');
		expect(describeError("A", { message: "m" })).toBe("A m");
	});
	test("notes each problem once, up to ten", () => {
		for (let i = 0; i < 20; i++) noteProblem("n", String(i % 15));
		expect(seenProblems()).toHaveLength(10);
	});
});
