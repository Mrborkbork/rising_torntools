import { describe, expect, test } from "bun:test";
import type { LiveState } from "@features/rising-shared/site";
import { getLiveRows, isChainRunning } from "./live-rows";

const NOW = Date.parse("2026-12-23T20:00:00Z");
const at = (seconds: number) => new Date(NOW + seconds * 1000).toISOString();
const chain = (change: Partial<NonNullable<LiveState["chain"]>> = {}): LiveState => ({
	chain: { title: "Saturday chain", hits: 1250, maxLength: 2500, timeout: 200, checkedAt: at(-20), startsAt: null, ...change },
	war: null,
});
const war = (startsIn: number, target: number | null = 5000): LiveState => ({
	chain: null,
	war: { enemy: "Aegis", ours: 1200, theirs: 980, target, startsAt: at(startsIn), live: startsIn <= 0 },
});

describe("getLiveRows", () => {
	test("is empty when nothing is on", () => expect(getLiveRows({ chain: null, war: null }, NOW)).toEqual([]));
	test("counts the chain timer down from the last check", () => {
		expect(getLiveRows(chain(), NOW)).toEqual([{ id: "chain", label: "Chain 1,250 / 2,500", value: "3:00", href: "/chains", urgent: false }]);
	});
	test("is urgent in the last 90 seconds", () => expect(getLiveRows(chain({ timeout: 110 }), NOW)[0]).toMatchObject({ value: "1:30", urgent: true }));
	test("holds at zero for a moment, then drops the chain", () => {
		expect(getLiveRows(chain({ timeout: 10 }), NOW)[0].value).toBe("0:00");
		expect(getLiveRows(chain({ timeout: 10, checkedAt: at(-55) }), NOW)).toEqual([]);
	});
	test("announces a planned chain", () => {
		const planned = { hits: null, timeout: null, checkedAt: null };
		expect(getLiveRows(chain({ ...planned, startsAt: at(1800) }), NOW)[0]).toMatchObject({ label: "Saturday chain", value: "in 30 min" });
		expect(getLiveRows(chain({ ...planned, startsAt: at(-60) }), NOW)[0].value).toBe("starting");
	});
	test("shows the war score once it's on, and the wait before that", () => {
		expect(getLiveRows(war(-60), NOW)[0]).toMatchObject({ label: "War vs Aegis", value: "1,200 – 980 of 5,000" });
		expect(getLiveRows(war(-60, null), NOW)[0].value).toBe("1,200 – 980");
		expect(getLiveRows(war(5400), NOW)[0].value).toBe("in 1 h 30 min");
	});
});

test("isChainRunning needs a live reading", () => {
	expect(isChainRunning(chain(), NOW)).toBe(true);
	expect(isChainRunning(chain({ hits: null }), NOW)).toBe(false);
	expect(isChainRunning({ chain: null, war: null }, NOW)).toBe(false);
});
