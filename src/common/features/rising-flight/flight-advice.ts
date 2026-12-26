import { TO_MILLIS } from "@common/utilities/utilities";

/** People stay a while to shop, so landing just in time counts as cutting it close. */
const CLOSE = TO_MILLIS.HOURS;
/** Further off than this, a crime is no reason to mention it. */
const FAR_OFF = TO_MILLIS.DAYS;

export interface FlightAdvice {
	level: "late" | "close" | "fine";
	text: string;
}

const twoDigits = (value: number) => String(value).padStart(2, "0");

/** Torn's own clock, with the day in front when it isn't today. */
export function tornClock(at: number, now: number): string {
	const date = new Date(at);
	const time = `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())} TCT`;
	const days = Math.floor(at / TO_MILLIS.DAYS) - Math.floor(now / TO_MILLIS.DAYS);
	return days === 0 ? time : days === 1 ? `${time} tomorrow` : `${time} on ${date.getUTCDate()}/${date.getUTCMonth() + 1}`;
}

/** Whether a flight there and straight back fits in before the crime. Null when the crime is too far off to matter. */
export function flightAdvice(crime: { crime: string; readyAt: string | null; open: number }, oneWay: number, now: number): FlightAdvice | null {
	if (!crime.readyAt) return null;

	const ready = Date.parse(crime.readyAt);
	const back = now + oneWay * 2;
	const clock = (at: number) => tornClock(at, now);

	if (ready <= now) return { level: "late", text: `Don't fly. Your crime, ${crime.crime}, is ready now, and the whole team would have to wait for you.` };

	const when = `Your crime, ${crime.crime}, ${crime.open ? "could be ready" : "is ready"} at ${clock(ready)}`;
	const latest = ready - oneWay * 2;
	if (back > ready)
		return {
			level: "late",
			text: `Don't fly. ${when} and you'd be back at ${clock(back)} at the earliest. The whole team would have to wait for you.`,
		};
	if (ready - back < CLOSE)
		return {
			level: "close",
			text: `Cutting it close. ${when} and you'd be back at ${clock(back)} if you came straight home. Take off by ${clock(latest)} at the latest.`,
		};
	return back > ready - FAR_OFF ? { level: "fine", text: `${when}. For this flight, take off by ${clock(latest)} at the latest.` } : null;
}
