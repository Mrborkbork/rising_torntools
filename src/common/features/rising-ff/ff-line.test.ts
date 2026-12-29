import { describe, expect, test } from "bun:test";
import { ffBadge, ffCells, ffOutlook, ffInline, ffLine, shortScore, shortStats } from "./ff-line";

describe("shortStats", () => {
	test("shortens big numbers", () => {
		expect(shortStats(1_250_000_000)).toBe("1.25b");
		expect(shortStats(375_000_000)).toBe("375m");
		expect(shortStats(12_400_000_000)).toBe("12.4b");
		expect(shortStats(2_100_000_000_000)).toBe("2.1t");
		expect(shortStats(250_000)).toBe("250k");
	});
});

describe("shortScore", () => {
	test("shortens battle scores", () => {
		expect(shortScore(63_245)).toBe("63.2k");
		expect(shortScore(950)).toBe("950");
		expect(shortScore(1_200_000)).toBe("1.2m");
	});
});

describe("ffLine", () => {
	test("says what our fights show and the Fair Fight for the viewer", () => {
		expect(ffLine({ id: 1, total: 375_000_000, kind: "estimate", samples: 2, fairFight: 1.5, updated: 0 })).toBe(
			"The Rising: about 375m battle stats · Fair Fight 1.50 for you · from 2 of our fights",
		);
	});
	test("says at least when every hit was capped, adds the battle score, and copes with no stats of your own", () => {
		expect(ffLine({ id: 1, total: 1_500_000_000, score: 54_772, kind: "atleast", samples: 1, fairFight: null, updated: 0 })).toBe(
			"The Rising: at least 1.5b battle stats (score 54.8k) · from 1 of our fight",
		);
	});
	test("marks a capped Fair Fight", () => {
		expect(ffLine({ id: 1, total: 1_000_000_000, kind: "atleast", samples: 3, fairFight: 3, updated: 0 })).toBe(
			"The Rising: at least 1b battle stats · Fair Fight 3.00 for you (capped) · from 3 of our fights",
		);
	});
	test("shows a spy report with its date", () => {
		expect(ffLine({ id: 1, total: 2_000_000_000, score: 80_000, kind: "spy", samples: 1, fairFight: 2.4, updated: 0, spiedOn: "2026-12-03" })).toBe(
			"The Rising: spy report: 2b battle stats (score 80k) · Fair Fight 2.40 for you · spied 3 Dec 2026",
		);
	});
	test("shows the site's guess as a guess, with how far off it usually is", () => {
		expect(ffLine({ id: 1, total: 800_000_000, score: 63_200, kind: "model", samples: 0, fairFight: 2.1, updated: 0, typical: 1.84 })).toBe(
			"The Rising: a guess of 800m+ battle stats (score ~63.2k, typically off by ×1.8) · Fair Fight ~2.10 for you",
		);
	});
});

describe("ffInline", () => {
	test("is short, and marks a guess", () => {
		expect(ffInline({ id: 1, total: 800_000_000, score: 63_200, kind: "model", samples: 0, fairFight: 2.14, updated: 0 })).toBe(
			"The Rising guess: 800m+ (score ~63.2k) · FF ~2.1",
		);
		expect(ffInline({ id: 1, total: 2_000_000_000, score: 80_000, kind: "spy", samples: 1, fairFight: 2.4, updated: 0 })).toBe(
			"The Rising spy: 2b (score 80k) · FF 2.4",
		);
		expect(ffInline({ id: 1, total: 1_500_000_000, kind: "atleast", samples: 1, fairFight: null, updated: 0 })).toBe("The Rising: at least 1.5b");
	});
});

describe("ffBadge", () => {
	test("shows just the score, marked by how sure we are", () => {
		expect(ffBadge({ id: 1, total: 800_000_000, score: 63_200, kind: "model", samples: 0, fairFight: 2.1, updated: 0 })?.text).toBe("~63.2k");
		expect(ffBadge({ id: 1, total: 2_000_000_000, score: 80_000, kind: "spy", samples: 1, fairFight: 2.4, updated: 0 })?.text).toBe("80k");
		expect(ffBadge({ id: 1, total: 1_000_000_000, score: 54_772, kind: "atleast", samples: 2, fairFight: 3, updated: 0 })?.text).toBe("≥54.8k");
	});
	test("colours by whether you can beat them", () => {
		const base = { id: 1, total: 1, samples: 1, fairFight: 2, updated: 0, mine: 100_000 } as const;
		expect(ffOutlook({ ...base, kind: "spy", score: 200_000 })).toBe("red");
		expect(ffOutlook({ ...base, kind: "spy", score: 110_000 })).toBe("orange");
		expect(ffOutlook({ ...base, kind: "spy", score: 100_000 })).toBe("blue");
		expect(ffOutlook({ ...base, kind: "spy", score: 80_000 })).toBe("green");
		expect(ffOutlook({ ...base, kind: "spy", score: 50_000 })).toBe("white");
		expect(ffOutlook({ ...base, kind: "spy", score: 10_000 })).toBe("gray");
		expect(ffOutlook({ ...base, mine: undefined, kind: "spy", score: 10_000 })).toBeNull();
	});
	test("a rough guess is nudged towards caution", () => {
		const base = { id: 1, total: 1, samples: 0, fairFight: 2, updated: 0, mine: 100_000, kind: "model", typical: 1.7 } as const;
		expect(ffOutlook({ ...base, score: 65_000 })).toBe("blue");
		expect(ffOutlook({ ...base, score: 40_000 })).toBe("white");
		expect(ffOutlook({ ...base, score: 5_000 })).toBe("gray");
	});
	test("a score from fights is only a minimum, so never gray, white or green", () => {
		const base = { id: 1, total: 1, samples: 2, fairFight: 3, updated: 0, mine: 100_000, kind: "atleast" } as const;
		expect(ffOutlook({ ...base, score: 10_000 })).toBe("blue");
		expect(ffOutlook({ ...base, score: 110_000 })).toBe("orange");
		expect(ffOutlook({ ...base, score: 300_000 })).toBe("red");
	});
	test("has nothing to show without a score", () => {
		expect(ffBadge({ id: 1, total: 1_000_000_000, kind: "atleast", samples: 2, fairFight: 3, updated: 0 })).toBeNull();
	});
});

describe("rough guesses", () => {
	const rough = { id: 1, total: 55_200_000, score: 14_900, kind: "model", samples: 0, fairFight: 1.4, updated: 0, typical: 1.8, rough: true } as const;
	test("are shown as a floor, not an estimate", () => {
		expect(ffBadge(rough)).toMatchObject({ text: "14.9k+", kind: "unsure" });
		expect(ffInline(rough)).toContain("few like them");
		expect(ffLine(rough)).toContain("probably much stronger");
	});
});

describe("ffCells", () => {
	test("gives the box on a profile its cells", () => {
		const spy = { id: 1, total: 2e9, score: 80_000, kind: "spy", samples: 1, fairFight: 2.4, updated: 0, mine: 100_000, spiedOn: "2026-12-03" } as const;
		expect(ffCells(spy)).toMatchObject({ score: "80k", you: "80%", ff: "2.40", source: "Spy report", when: "3 Dec 2026", kind: "green" });
		const model = { id: 1, total: 1e8, score: 20_000, kind: "model", samples: 0, fairFight: 1.5, updated: 0, mine: 100_000, typical: 1.8 } as const;
		expect(ffCells(model)).toMatchObject({ score: "~20k", you: "20%", ff: "~1.50", source: "Guess", when: "off by ×1.8", kind: "gray" });
	});
});
