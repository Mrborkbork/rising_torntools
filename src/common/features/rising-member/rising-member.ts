import { createContainer } from "@common/utilities/dom/containers";
import { elementBuilder } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElement } from "@common/utilities/dom/requires";
import { formatNumber, formatTime } from "@common/utilities/formatting";
import { settings } from "@common/utilities/storage/database";
import { getPageStatus } from "@common/utilities/torn";
import { Feature } from "@features/feature";
import { RISING_FACTION_ID } from "@features/rising-shared/site";
import type { MemberFile } from "@features/rising-shared/site";
import { getMemberFile, siteUrl } from "@features/rising-shared/site-client";
import styles from "./rising-member.module.css";
import sharedStyles from "@features/rising-shared/rising-shared.module.css";

const STATE: Record<MemberFile["standards"][number]["state"], string> = {
	on_track: "Met",
	behind: "Behind",
	in_progress: "Not there yet",
	waiting: "No result yet",
	exempt: "Exempt",
};
const KIND: Record<string, string> = { note: "Note", warning: "Warning", praise: "Praise", away: "Away" };

async function showFile() {
	await requireElement(".user-info-value [href*='/forums.php']"); // There is always a link to the forums.

	// Only our own members are looked up, so the faction site never hears about anyone else's profile.
	const faction = findElement<HTMLAnchorElement>(".user-info-value [href*='/factions.php']", true);
	if (!faction || new URL(faction.href).searchParams.get("ID") !== RISING_FACTION_ID) return;

	const id = Number(findElement(".basic-info .user-info-value .bold").textContent.match(/\[(\d+)]/)?.[1]);
	if (!id) return;

	const answer = await getMemberFile(id);
	if (!answer.ok || !answer.data.allowed || !answer.data.file) return;

	const { days, owed, awayUntil, warnings, standards, notes } = answer.data.file;
	const facts = [
		awayUntil ? `Away until ${awayUntil}` : null,
		warnings ? `${warnings} ${warnings === 1 ? "warning" : "warnings"} in 90 days` : "No warnings in 90 days",
		days === null ? null : `${formatNumber(days)} days in the faction`,
		owed ? `Owed ${formatNumber(owed, { currency: true })} in payouts` : null,
	].filter(Boolean);

	const { content } = createContainer("The Rising: leadership", { id: "risingMember", previousElement: findElement(".profile-wrapper"), class: "mt10" });
	content.appendChild(
		elementBuilder({
			type: "div",
			class: styles.file,
			children: [
				elementBuilder({ type: "p", class: awayUntil || warnings ? styles.notable : "", text: facts.join(" · ") }),
				elementBuilder({
					type: "ul",
					children: standards.map(({ label, detail, state }) =>
						elementBuilder({
							type: "li",
							dataset: { state },
							children: [elementBuilder({ type: "b", text: STATE[state] }), ` ${label}: ${detail}`],
						}),
					),
				}),
				...(notes.length
					? [
							elementBuilder({
								type: "ul",
								children: notes.map(({ kind, body, author, at }) =>
									elementBuilder({
										type: "li",
										children: [
											elementBuilder({ type: "b", text: KIND[kind] ?? kind }),
											` ${body} `,
											elementBuilder({
												type: "small",
												text: `${author ?? "The bot"}, ${formatTime({ milliseconds: Date.parse(at) }, { type: "ago", short: true })}`,
											}),
										],
									}),
								),
							}),
						]
					: []),
				elementBuilder({
					type: "a",
					class: sharedStyles.button,
					href: siteUrl(`/roster/${id}`),
					text: "Open their file or add a note",
					attributes: { target: "_blank", rel: "noopener noreferrer" },
				}),
			],
		}),
	);
}

export default class RisingMemberFeature extends Feature {
	constructor() {
		super("Member File", "rising");
	}

	override precondition() {
		return getPageStatus().access;
	}

	override isEnabled() {
		return settings.pages.rising.leadership;
	}

	override async execute() {
		await showFile();
	}

	override requiresScreenInformation() {
		return false;
	}
}
