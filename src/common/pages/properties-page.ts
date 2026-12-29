import { getHashParameters } from "@common/utilities/dom/dom";
import { findElement } from "@common/utilities/dom/find-elements";
import { requireElement } from "@common/utilities/dom/requires";
import { EVENT_CHANNELS, triggerCustomListener } from "@common/utilities/events";

export interface TornInternalSellPropertySuccess {
	link: string;
	success: boolean;
	text: string;
}
export type TornInternalSellProperty = { success: false; text: string } | TornInternalSellPropertySuccess;

export function setupPropertiesPage() {
	let route = decidePropertiesRoute();

	requireElement("#properties-page-wrap").then((wrapper) => {
		requireElement(".ajax-preloader", { invert: true, parent: wrapper }).then(() => {
			if (route) triggerCustomListener(EVENT_CHANNELS.PROPERTIES__ROUTE, { route });
		});

		window.addEventListener("hashchange", async () => {
			const oldRoute = route;
			const newRoute = decidePropertiesRoute();
			route = newRoute;
			// A page we don't handle (such as a single property's details): nothing to do until they come back to one we do.
			if (!newRoute) return;
			if (oldRoute && !hasRouteChanged(oldRoute, newRoute)) {
				return;
			}

			await requireElement(ROUTE_ROOT_MAP[newRoute.page]);
			await requireElement(".ajax-preloader", { invert: true, parent: wrapper });

			const tabName = getTab(newRoute.page);
			if (tabName) await requireElement(`.ui-state-active[aria-controls='${tabName}']`);

			const pagination = getPaginationPage(newRoute.page);
			if (pagination !== null) {
				if (findElement(".page-number.active", true)) {
					await requireElement(`.page-number.active[page='${pagination}']`);
				}
				await requireElement(".properties-list > li");
			}

			if (!oldRoute || oldRoute.page !== newRoute.page) {
				triggerCustomListener(EVENT_CHANNELS.PROPERTIES__ROUTE, { route: newRoute });
			} else if (oldRoute.paramStart !== newRoute.paramStart || oldRoute.paramTab !== newRoute.paramTab) {
				triggerCustomListener(EVENT_CHANNELS.PROPERTIES__ROUTE_PAGE, { route: newRoute });
			}
		});
	});
}

export type PropertiesPage = "all-properties" | "your-properties" | "spouse-properties" | "options";

export interface PropertiesRoute {
	page: PropertiesPage;
	paramStart: number | null;
	paramTab: string | null;
}

/** The route for the page the hash points at, or null for a page we don't handle (so the extension stays quiet rather than reporting an error). */
function decidePropertiesRoute(): PropertiesRoute | null {
	let page: PropertiesPage;
	let paramStart: number | null = null;
	let paramTab: string | null = null;

	const params = getHashParameters();

	const step = params.get("p");
	if (!step || step === "properties") {
		page = "all-properties";
		paramStart = params.has("start") ? parseInt(params.get("start")!) : null;
	} else if (step === "yourProperties") {
		page = "your-properties";
		paramStart = params.has("start") ? parseInt(params.get("start")!) : null;
	} else if (step === "spousesProperties") {
		page = "spouse-properties";
		paramStart = params.has("start") ? parseInt(params.get("start")!) : null;
	} else if (step === "options") {
		page = "options";
		paramTab = params.get("tab");
	} else return null;

	return { page, paramStart, paramTab };
}

function hasRouteChanged(oldRoute: PropertiesRoute, newRoute: PropertiesRoute) {
	return oldRoute.page !== newRoute.page || oldRoute.paramStart !== newRoute.paramStart || oldRoute.paramTab !== newRoute.paramTab;
}

const ROUTE_ROOT_MAP: Record<PropertiesPage, string> = {
	"all-properties": ".properties-list",
	"your-properties": ".properties-list",
	"spouse-properties": ".properties-list",
	options: ".property-option",
};

function getTab(page: PropertiesPage) {
	switch (page) {
		case "all-properties":
			return "all";
		case "your-properties":
			return "your";
		case "spouse-properties":
			return "spouses";
		case "options":
			return null;
	}
}

function getPaginationPage(page: PropertiesPage) {
	if (page === "options") return null;

	const params = getHashParameters();
	if (!params.has("start")) return 1;

	const start = parseInt(params.get("start")!);

	return start / 12 + 1;
}
