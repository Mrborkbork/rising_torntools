import "./stats-estimate.css";
import { fetchData } from "@common/utilities/connections/api-fetcher";
import { elementBuilder, showLoadingPlaceholder } from "@common/utilities/dom/dom";
import { findAllElements, findElement } from "@common/utilities/dom/find-elements";
import { EVENT_CHANNELS, triggerCustomListener } from "@common/utilities/events";
import { ttCache } from "@common/utilities/storage/cache";
import { settings } from "@common/utilities/storage/database";
import { RANK_TRIGGERS, RANKS } from "@common/utilities/torn";
import { sleep, TO_MILLIS, noop } from "@common/utilities/utilities";
import { ffBadge } from "@features/rising-ff/ff-line";
import type { FFEstimate } from "@features/rising-shared/site";
import { getFFMany } from "@features/rising-shared/site-client";
import type { UserPersonalStatsPopular, UserProfileResponse } from "tornapi-typescript";

const ESTIMATE_INSTANCES: { [name: string]: StatsEstimate } = {};

/** What the faction site knows about each player on the page (a spy, our fights or its guess), shown after the estimate. */
const risingPlayers = new Map<number, FFEstimate>();
const risingAsked = new Set<number>();
const rowOfField = new WeakMap<HTMLElement, HTMLElement>();

function applyRising() {
	for (const field of findAllElements("[data-rising-id]")) {
		const player = risingPlayers.get(Number(field.dataset.risingId));
		if (!player) continue;

		// The score goes beside the player's name banner, as soon as we know it.
		const row = rowOfField.get(field);
		const badge = ffBadge(player);
		if (row && badge && !findElement(".tt-rising-badge", row, true)) {
			// Placed the way the big stat scripts do it: a zero-size holder just before the banner, with the box floating over its corner.
			const banner = findElement("[class*='honorWrap___'], .user.name", row, true);
			if (banner?.parentElement) {
				const inList = banner.matches(".user.name") && !!banner.closest(".user-info-list-wrap");
				const holder = elementBuilder({ type: "div", class: "tt-rising-holder" });
				holder.appendChild(
					elementBuilder({
						type: "div",
						class: "tt-rising-box",
						attributes: { style: `margin: ${inList ? "6px 3px" : "-10px -9px"}` },
						children: [
							elementBuilder({
								type: "div",
								class: `tt-rising-badge tt-rising-${badge.kind}`,
								text: badge.text,
								attributes: { title: badge.title },
							}),
						],
					}),
				);
				banner.parentElement.insertBefore(holder, banner);
			}
		}
	}
}

const risingTries = new Map<number, number>();

/** Asks the site about these players. Anyone it has no number for yet (it collects new players as it is asked) is asked again a few seconds later, a few times. */
async function loadRising(ids: number[]) {
	if (!settings.pages.rising.fairFight) return;

	const todo = ids.filter((id) => !risingAsked.has(id));
	for (const id of todo) risingAsked.add(id);

	for (let i = 0; i < todo.length; i += 100) {
		const answer = await getFFMany(todo.slice(i, i + 100)).catch(() => null);
		if (!answer?.ok) continue;
		for (const player of answer.data.players) risingPlayers.set(player.id, player);
	}
	applyRising();

	const missing = todo.filter((id) => !risingPlayers.has(id) && (risingTries.get(id) ?? 0) < 3);
	if (!missing.length) return;
	for (const id of missing) {
		risingTries.set(id, (risingTries.get(id) ?? 0) + 1);
		risingAsked.delete(id);
	}
	setTimeout(() => void loadRising(missing), 8000);
}

interface EstimateQueue {
	row: HTMLElement;
	section: HTMLElement;
	id: number;
	hasFilter: boolean;
}

interface EstimationRequest {
	id: number;
	level: number;
}

interface ElementPlaceholder {
	section: HTMLElement;
	field: HTMLElement;
}

interface ShowEstimatesOptions {
	generator: () => ElementPlaceholder;
	hasFilter: boolean;
	placement: (row: HTMLElement) => HTMLElement;
}

export class StatsEstimate {
	private queue: EstimateQueue[];
	running: boolean;
	private readonly isList: boolean;

	constructor(name: string, isList: boolean) {
		this.queue = [];
		this.running = false;

		this.isList = isList;

		ESTIMATE_INSTANCES[name] = this;
	}

	showEstimates(selector: string, handler: (row: HTMLElement) => EstimationRequest | null, partialOptions: Partial<ShowEstimatesOptions> = {}) {
		const options: ShowEstimatesOptions = {
			generator: (): ElementPlaceholder => {
				const element = elementBuilder({ type: "div", class: "tt-stats-estimate" });

				return { section: element, field: element };
			},
			hasFilter: false,
			placement: (row) => row,
			...partialOptions,
		};

		const listed: number[] = [];

		findAllElements(selector)
			.filter((row) => !row.classList.contains("tt-estimated") && (!row.classList.contains("tt-hidden") || row.dataset.hideReason === "statsEstimates"))
			.forEach((row) => {
				const request = handler(row);
				if (!request) return;

				const { id, level } = request;
				if (level && settings.scripts.statsEstimate.maxLevel && settings.scripts.statsEstimate.maxLevel < level) return;

				const { section, field } = options.generator();
				if (this.isList) {
					field.dataset.risingId = String(id);
					rowOfField.set(field, row);
					listed.push(id);
				}

				row.classList.add("tt-estimated");
				options.placement(row).insertAdjacentElement("afterend", section);

				showLoadingPlaceholder(field, true);
				if (row.classList.contains("tt-hidden")) section.classList.add("tt-hidden");

				let estimate: string | undefined;
				if (ttCache.hasValue("stats-estimate", id)) {
					estimate = ttCache.get<string>("stats-estimate", id);
				}

				if (estimate) {
					field.textContent = `Stats Estimate: ${estimate}`;
					applyRising();
					if (options.hasFilter) row.dataset.estimate = estimate;

					showLoadingPlaceholder(field, false);
					if (options.hasFilter) triggerCustomListener(EVENT_CHANNELS.STATS_ESTIMATED, { row });
				} else if (settings.scripts.statsEstimate.cachedOnly) {
					if (settings.scripts.statsEstimate.displayNoResult) field.textContent = "No cached result found!";
					else {
						row.classList.remove("tt-estimated");
						section.remove();
					}
					if (options.hasFilter) {
						row.dataset.estimate = "none";
						triggerCustomListener(EVENT_CHANNELS.STATS_ESTIMATED, { row });
					}

					showLoadingPlaceholder(field, false);
				} else this.queue.push({ row, section: field, id, hasFilter: options.hasFilter });
			});

		if (listed.length) void loadRising(listed);
		this.runQueue().then(noop);
	}

	async runQueue() {
		if (this.running || !this.queue.length) return;

		this.running = true;

		while (this.queue.length) {
			const { row, section, id, hasFilter } = this.queue.shift()!;

			if (row.classList.contains("tt-hidden") && row.dataset.hideReason !== "statsEstimates") {
				row.classList.remove("tt-estimated");
				section.remove();
				continue;
			}

			try {
				const estimate = await this.fetchEstimate(id);

				section.textContent = `Stats Estimate: ${estimate}`;
				applyRising();
				if (hasFilter) {
					row.dataset.estimate = estimate;
					triggerCustomListener(EVENT_CHANNELS.STATS_ESTIMATED, { row, estimate });
				}
			} catch (error) {
				const estimateError = error as { message?: string; show?: boolean };
				if (estimateError.show) {
					section.textContent = estimateError.message ?? "";
				} else {
					section.remove();
				}
				// if (hasFilter) triggerCustomListener(EVENT_CHANNELS.STATS_ESTIMATED, { row });
			}
			showLoadingPlaceholder(section, false);

			await sleep(settings.scripts.statsEstimate.delay);
		}

		this.running = false;
	}

	clearQueue() {
		for (const { row, section } of this.queue) {
			row.classList.remove("tt-estimated");
			section.remove();
		}

		this.queue = [];
	}

	getEstimate(rank: string, level: number, crimes: number, networth: number) {
		const matchedRank = rank.match(/[A-Z][a-z ]+/g)?.[0].trim();
		if (!matchedRank) return "N/A";

		const triggersLevel = RANK_TRIGGERS.level.filter((x) => x <= level).length;
		const triggersCrimes = RANK_TRIGGERS.crimes.filter((x) => x <= crimes).length;
		const triggersNetworth = RANK_TRIGGERS.networth.filter((x) => x <= networth).length;

		const triggersStats = RANKS[matchedRank] - triggersLevel - triggersCrimes - triggersNetworth - 1;

		return RANK_TRIGGERS.stats[triggersStats] ?? "N/A";
	}

	async fetchEstimate(id: number) {
		let estimate: string | undefined;
		let data: (UserProfileResponse & UserPersonalStatsPopular) | undefined;
		if (ttCache.hasValue("stats-estimate", id)) {
			estimate = ttCache.get<string>("stats-estimate", id);
		} else {
			if (this.isList && settings.scripts.statsEstimate.cachedOnly)
				throw { message: "No cached result found!", show: settings.scripts.statsEstimate.displayNoResult };

			try {
				data = await fetchData<UserProfileResponse & UserPersonalStatsPopular>("tornv2", {
					section: "user",
					id,
					selections: ["profile", "personalstats"],
					params: { cat: "popular" },
					silent: true,
				});
			} catch (error) {
				const apiError = error as { error?: string; code?: number };
				let message: string;
				if (apiError.error) message = apiError.error;
				else if (apiError.code) message = `Unknown (code ${apiError.code})`;
				else message = typeof error === "string" ? error : "Unknown error";

				throw { message, show: true };
			}
		}

		if (!estimate) {
			if (data) {
				const {
					profile: {
						rank,
						level,
						last_action: { timestamp: lastAction },
					},
					personalstats: {
						networth: { total: networth },
						crimes: { total: crimes },
					},
				} = data;

				estimate = this.getAndCacheResult(id, rank, level, crimes, networth, lastAction * 1000);
			} else {
				throw { message: "Failed to load estimate.", show: true };
			}
		}

		return estimate;
	}

	cacheResult(id: number, estimate: string, lastAction: number) {
		let days = 7;

		if (estimate === RANK_TRIGGERS.stats.at(-1)) days = 31;
		else if (lastAction && lastAction <= Date.now() - TO_MILLIS.DAYS * 180) days = 31;
		else if (estimate === "N/A") days = 1;

		return ttCache.set({ [id]: estimate }, TO_MILLIS.DAYS * days, "stats-estimate");
	}

	getAndCacheResult(id: number, rank: string, level: number, crimes: number, networth: number, lastAction: number) {
		const isOldSystem = new Date(lastAction).getUTCFullYear() <= 2015;
		if (isOldSystem) return "N/A";

		const estimate = this.getEstimate(rank, level, crimes, networth);
		this.cacheResult(id, estimate, lastAction);

		return estimate;
	}
}
