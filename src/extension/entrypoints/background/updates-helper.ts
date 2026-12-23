import type { FactionV1Crimes } from "@common/utilities/connections/torn-api/api-v1.types";

export function calculateOC(crimes: FactionV1Crimes, user: number) {
	return (
		Object.values(crimes)
			.reverse()
			.filter(({ initiated }) => !initiated)
			.filter(({ participants }) => participants.map((value) => parseInt(Object.keys(value)[0])).includes(user))
			.map(({ time_ready }) => time_ready * 1000)
			.find((time) => !!time) ?? -1
	);
}

interface EducationState {
	education?: { current?: unknown };
}

/** The first update after setting an API key has no earlier education data to compare with. */
export function hasCourseEnded(before: EducationState, after: EducationState): boolean {
	return !!before.education?.current && !after.education?.current;
}
