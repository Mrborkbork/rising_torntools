import { isInternalFaction, setupFactionsPage } from "@common/pages/factions-page";
import { setupTravelHomePage } from "@common/pages/travel-home-page";
import { FEATURE_MANAGER } from "@common/utilities/context";
import { requireDOMContentLoaded } from "@common/utilities/dom/requires";
import { getPage } from "@common/utilities/torn";
import { TO_MILLIS } from "@common/utilities/utilities";
import type { Feature } from "@features/feature";
import RisingAddictionFeature from "@features/rising-addiction/rising-addiction";
import RisingBankFeature from "@features/rising-bank/rising-bank";
import RisingBarFeature from "@features/rising-bar/rising-bar";
import RisingBoxFeature, { allowBoxAnywhere } from "@features/rising-box/rising-box";
import RisingChatFeature from "@features/rising-chat/rising-chat";
import RisingCrimesFeature from "@features/rising-crimes/rising-crimes";
import RisingDeskFeature from "@features/rising-desk/rising-desk";
import RisingEventsFeature from "@features/rising-events/rising-events";
import RisingFFFeature from "@features/rising-ff/rising-ff";
import RisingFlightFeature from "@features/rising-flight/rising-flight";
import RisingLeadershipFeature from "@features/rising-leadership/rising-leadership";
import RisingMarketItemFeature from "@features/rising-market/rising-market-item";
import RisingMarketListFeature from "@features/rising-market/rising-market-list";
import RisingMarketTradeFeature from "@features/rising-market/rising-market-trade";
import RisingMemberFeature from "@features/rising-member/rising-member";
import RisingReviveFeature from "@features/rising-revive/rising-revive";
import { noteProblem } from "@features/rising-shared/problem-log";
import { setRisingHost } from "@features/rising-shared/site";
import RisingStandingFeature from "@features/rising-standing/rising-standing";
import RisingStocksFeature from "@features/rising-stocks/rising-stocks";
import RisingTravelFeature from "@features/rising-travel/rising-travel";
import RisingWantedFeature from "@features/rising-wanted/rising-wanted";
import { registerCoreUserscriptContext } from "@userscripts/runtime/context/script-core-context";
import { registerDatabaseUserscriptContext } from "@userscripts/runtime/context/script-database-context";
import { registerInjectorUserscriptContext } from "@userscripts/runtime/context/script-injector-context";
import { showLinkBox } from "./link-box";
import { askPhone, getPhoneLink, PhoneHost, setPhoneLink } from "./phone-site";
import settingsManifest from "./settings-manifest";

/** Each tool on its own, so one that fails doesn't take the others with it. */
async function run(feature: Feature) {
	try {
		if (!(await feature.precondition()) || !feature.isEnabled()) return;
		if (typeof (await feature.requirements()) === "string") return;

		feature.initialise();
		await feature.execute();
	} catch (error) {
		noteProblem(`"${feature.name}" failed.`, error);
		FEATURE_MANAGER.logError(`"${feature.name}" failed.`, error);
	}
}

async function start() {
	await requireDOMContentLoaded();
	registerCoreUserscriptContext();
	setRisingHost(PhoneHost);
	await registerDatabaseUserscriptContext("tt_rising", settingsManifest);

	const page = getPage();
	const ownFaction = page === "factions" && isInternalFaction;
	const link = await getPhoneLink();
	if (!link) {
		if (page === "home" || page === "travel" || ownFaction) await showLinkBox();
		return;
	}

	registerInjectorUserscriptContext();
	allowBoxAnywhere();
	const features: Feature[] = [new RisingBarFeature(), new RisingReviveFeature(), new RisingChatFeature(), new RisingAddictionFeature()];
	if (page === "home" || ownFaction) features.unshift(new RisingBoxFeature(), new RisingEventsFeature(), new RisingStandingFeature());
	if (page === "profiles") features.push(new RisingMemberFeature(), new RisingFFFeature(), new RisingWantedFeature());
	if (page === "attack") features.push(new RisingFFFeature(), new RisingWantedFeature());
	if (page === "stocks") features.push(new RisingStocksFeature());
	if (page === "itemmarket") features.push(new RisingMarketItemFeature());
	if (page === "trade") features.push(new RisingMarketTradeFeature());
	if (page === "item") features.push(new RisingMarketListFeature());
	if (page === "travel") {
		features.push(new RisingFlightFeature(), new RisingTravelFeature());
		void setupTravelHomePage().catch((error) => noteProblem("The travel page failed.", error));
	}
	if (ownFaction) {
		features.push(new RisingBankFeature(), new RisingDeskFeature(), new RisingLeadershipFeature(), new RisingCrimesFeature());
		void setupFactionsPage().catch((error) => noteProblem("The faction page failed.", error));
	}
	for (const feature of features) void run(feature);

	if (Date.now() - link.checkedAt > TO_MILLIS.HOURS) {
		const answer = await askPhone(link.token, "");
		if (answer.ok) await setPhoneLink({ ...link, name: answer.data.name, release: answer.data.release, checkedAt: Date.now() });
		else if (answer.status === 401) await setPhoneLink(null);
	}
}

void start();
