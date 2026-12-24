import { describe, expect, test } from "bun:test";
import { getDeskAlerts } from "./desk-alerts";

const ask = (...ids: number[]) => ({ banker: true, waiting: ids.map((id) => ({ id, name: `P${id}`, text: "$1" })) });
const watch = { banker: true, checkedAt: 0, lastId: 5 };

describe("getDeskAlerts", () => {
	test("only takes note the first time", () =>
		expect(getDeskAlerts(undefined, ask(4, 5), 9)).toEqual({ next: { banker: true, checkedAt: 9, lastId: 5 }, alerts: [] }));
	test("tells about each new request once", () => {
		const { next, alerts } = getDeskAlerts(watch, ask(5, 6), 9);
		expect(alerts).toEqual([{ id: 6, message: "P6 asked for $1." }]);
		expect(getDeskAlerts(next, ask(5, 6), 10).alerts).toEqual([]);
	});
	test("remembers the newest after it has been dealt with", () => expect(getDeskAlerts(watch, ask(), 9).next.lastId).toBe(5));
	test("bundles a rush into one alert", () =>
		expect(getDeskAlerts(watch, ask(6, 7, 8, 9), 9).alerts).toEqual([{ id: 9, message: "4 new requests are waiting for a banker." }]));
	test("stays quiet for someone who isn't a banker", () =>
		expect(getDeskAlerts(watch, { banker: false, waiting: [] }, 9)).toEqual({ next: { banker: false, checkedAt: 9, lastId: 5 }, alerts: [] }));
});
