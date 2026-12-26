import { TO_MILLIS } from "@common/utilities/utilities";
import type { ComingUp } from "@features/rising-shared/site";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const twoDigits = (value: number) => String(value).padStart(2, "0");

/** The two biggest units, as a countdown reads at a glance. */
export function countdown(millis: number): string {
	const minutes = Math.max(1, Math.ceil(millis / TO_MILLIS.MINUTES));
	const [days, hours, rest] = [Math.floor(minutes / 1440), Math.floor((minutes % 1440) / 60), minutes % 60];
	if (days) return hours ? `${days}d ${hours}h` : `${days}d`;
	if (hours) return rest ? `${hours}h ${rest}m` : `${hours}h`;
	return `${rest}m`;
}

/** Torn's own clock. Less than a week ahead, the day's name is enough. */
export function tornDay(at: number, now: number): string {
	const date = new Date(at);
	const time = `${twoDigits(date.getUTCHours())}:${twoDigits(date.getUTCMinutes())} TCT`;
	const days = Math.floor(at / TO_MILLIS.DAYS) - Math.floor(now / TO_MILLIS.DAYS);
	if (days === 0) return `today ${time}`;
	return days > 0 && days < 7 ? `${DAYS[date.getUTCDay()]} ${time}` : `${date.getUTCDate()}/${date.getUTCMonth() + 1} ${time}`;
}

export interface EventTime {
	state: "now" | "soon" | "later";
	text: string;
}

/** Null when it is over, which can happen while the page stays open. */
export function eventTime({ kind, start, end }: Pick<ComingUp, "kind" | "start" | "end">, now: number): EventTime | null {
	const starts = Date.parse(start);
	if (starts > now) return { state: starts - now <= TO_MILLIS.HOURS ? "soon" : "later", text: `in ${countdown(starts - now)}, ${tornDay(starts, now)}` };
	if (kind === "crime") return { state: "now", text: "Ready now" };
	if (!end) return kind === "war" ? { state: "now", text: "On now" } : null;

	const left = Date.parse(end) - now;
	return left > 0 ? { state: "now", text: `On now, ${countdown(left)} left` } : null;
}
