import { describe, expect, test } from "bun:test";
import { hasCourseEnded } from "./updates-helper";

const studying = { education: { current: { id: 1, until: 1 } } };
const idle = { education: { current: null } };

describe("hasCourseEnded", () => {
	test("is quiet on the first update, when nothing was stored yet", () => {
		expect(hasCourseEnded({}, studying)).toBe(false);
		expect(hasCourseEnded({}, idle)).toBe(false);
	});
	test("notices a course that ended", () => expect(hasCourseEnded(studying, idle)).toBe(true));
	test("is quiet while studying or doing nothing", () => {
		expect(hasCourseEnded(studying, studying)).toBe(false);
		expect(hasCourseEnded(idle, idle)).toBe(false);
	});
});
