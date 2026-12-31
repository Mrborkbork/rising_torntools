<script lang="ts">
	import { ttStorage } from "@common/utilities/context";
	import { Button } from "@svelte/components/ui/button";
	import { Input } from "@svelte/components/ui/input";
	import PlusIcon from "phosphor-svelte/lib/PlusIcon";
	import TrashIcon from "phosphor-svelte/lib/TrashIcon";
	import PriorityServiceConfiguration from "@/entrypoints/options/components/preferences/PriorityServiceConfiguration.svelte";
	import { settingsStore } from "../../../stores/database-store.svelte";
	import PreferenceSectionCard from "../PreferenceSectionCard.svelte";
	import PreferenceSettingGroup from "../PreferenceSettingGroup.svelte";
	import StorageSwitch from "../StorageSwitch.svelte";

	interface InactivityWarning {
		days: number | null;
		color: string;
	}

	function getWarningDraft(warning: InactivityWarning) {
		return warning.days === null || Number.isNaN(warning.days) ? "" : String(warning.days);
	}

	async function updateFactionInactivityWarning(nextWarnings: InactivityWarning[]) {
		await ttStorage.change({ settings: { factionInactivityWarning: nextWarnings } });
	}

	function addFactionInactivityWarning() {
		void updateFactionInactivityWarning([...$settingsStore.factionInactivityWarning, { days: null, color: "#ff0000" }]);
	}

	function updateFactionInactivityWarningField<K extends keyof InactivityWarning>(index: number, key: K, value: InactivityWarning[K]) {
		const nextWarnings = [...$settingsStore.factionInactivityWarning];
		const warning = nextWarnings[index];
		if (!warning) return;

		nextWarnings[index] = { ...warning, [key]: value };
		void updateFactionInactivityWarning(sortFactionInactivityWarnings(nextWarnings));
	}

	function updateFactionInactivityWarningDays(index: number, value: string) {
		const parsedDays = parseInt(value, 10);
		updateFactionInactivityWarningField(index, "days", value === "" || Number.isNaN(parsedDays) ? null : parsedDays);
	}

	function removeFactionInactivityWarning(index: number) {
		void updateFactionInactivityWarning($settingsStore.factionInactivityWarning.filter((_, warningIndex) => warningIndex !== index));
	}

	function sortFactionInactivityWarnings(warnings: InactivityWarning[]) {
		return [...warnings].sort((first, second) => (first.days ?? 0) - (second.days ?? 0));
	}
</script>

<div class="space-y-2">
	<PreferenceSectionCard title="The Rising">
		<PreferenceSettingGroup>
			<StorageSwitch path="settings.pages.rising.bar" label="War and chain bar" description="Shows on every page while a chain or ranked war is on." />
			<StorageSwitch path="settings.pages.rising.box" label="Rising box in the sidebar" description="What still needs doing, and the Hit next button." />
			<StorageSwitch
				path="settings.pages.rising.events"
				label="Coming up, in the sidebar"
				description="Countdowns to chains, wars, your crime and other events."
			/>
			<StorageSwitch path="settings.pages.rising.bank" label="Bank requests on the faction page" />
			<StorageSwitch path="settings.pages.rising.desk" label="Bank desk on the faction page" description="For bankers: waiting requests and the vault." />
			<StorageSwitch
				path="settings.pages.rising.deskAlerts"
				label="Tell me about new bank requests"
				description="For bankers: a notification when someone asks."
			/>
			<StorageSwitch
				path="settings.pages.rising.fairFight"
				label="Fair Fight from our own fights"
				description="On profiles and attack pages: what our wins against a player say about their stats. Sends the player's ID to the faction site."
			/>
			<StorageSwitch
				path="settings.pages.rising.market"
				label="Faction market on item and trade pages"
				description="Shows what members sell or want on Torn's item market, and checks a trade against the deal you agreed. Sends the item or trading partner's ID to the faction site."
			/>
			<StorageSwitch
				path="settings.pages.rising.wanted"
				label="Warn me about Most Wanted players"
				description="On profiles and attack pages: a flag when the player is on the faction's Most Wanted list. Sends the player's ID to the faction site."
			/>
			<StorageSwitch
				path="settings.pages.rising.standing"
				label="Your standing, in the sidebar"
				description="Your faction standards, season place, this week's leaderboard places and open crime slots."
			/>
			<StorageSwitch
				path="settings.pages.rising.stocks"
				label="Stock tips on the stock market"
				description="The best blocks to buy next and what your shares pay, from the faction site."
			/>
			<StorageSwitch
				path="settings.pages.rising.travel"
				label="Best trips on the travel page"
				description="The three most profitable trips right now, from the faction site's travel planner, using your own settings."
			/>
			<StorageSwitch
				path="settings.pages.rising.addiction"
				label="Addiction estimate in the sidebar"
				description="Shows your estimated addiction points under Company Addiction, from the faction site."
			/>
			<StorageSwitch
				path="settings.pages.rising.marketAlerts"
				label="Tell me about market offers and deals"
				description="A notification when someone makes an offer on your listing or a deal is agreed."
			/>
			<StorageSwitch path="settings.pages.rising.revive" label="Ask our revivers while in hospital" />
			<StorageSwitch path="settings.pages.rising.crimes" label="Suggest crime slots that suit you" />
			<StorageSwitch
				path="settings.pages.rising.leadership"
				label="Leadership tools on profiles and the faction page"
				description="For leadership: notes, standards and what is waiting."
			/>
		</PreferenceSettingGroup>
	</PreferenceSectionCard>

	<PreferenceSectionCard title="The Rising faction chat">
		<PreferenceSettingGroup>
			<StorageSwitch
				path="settings.pages.rising.chatStatus"
				label="Who is online, away or in hospital"
				description="Marks beside names in faction chat."
			/>
			<StorageSwitch path="settings.pages.rising.chatTimes" label="Time of each message" description="In Torn time, in faction chat." />
			<StorageSwitch
				path="settings.pages.rising.chatMentions"
				label="Mentions"
				description="Suggests names when you type @, and tells you when someone says yours."
			/>
			<StorageSwitch
				path="settings.pages.rising.chatAlerts"
				label="Mention alerts"
				description="A desktop notification when someone says your name while you are elsewhere."
			/>
			<StorageSwitch path="settings.pages.rising.chatReply" label="Reply button" description="Shows on a message when you point at it." />
			<StorageSwitch
				path="settings.pages.rising.chatShortcuts"
				label="Shortcuts"
				description="Type / to see them: /bank, /revive, /hit, /balance, /oc and /who."
			/>
			<StorageSwitch path="settings.pages.rising.chatNotice" label="Pinned notice" description="From leadership, at the top of the chat." />
			<StorageSwitch path="settings.pages.rising.chatNew" label="New since you left" description="A line above the first message you haven't seen." />
			<StorageSwitch path="settings.pages.rising.chatLeaders" label="Leaders in gold" description="So their messages stand out." />
			<StorageSwitch path="settings.pages.rising.chatMembers" label="Member list" description="Opens from the number online, above the text box." />
		</PreferenceSettingGroup>
	</PreferenceSectionCard>

	<PreferenceSectionCard title="Faction">
		<PreferenceSettingGroup>
			<StorageSwitch path="settings.pages.faction.idBesideFactionName" label="Reformat faction names as 'FACTIONNAME [ID]'" />
			<StorageSwitch path="settings.pages.faction.showFullInfobox" label="Show the option to show the description without scroll bar" />
			<StorageSwitch path="settings.pages.faction.foldableInfobox" label="Make infobox foldable" />
			<StorageSwitch path="settings.pages.faction.highlightOwnRow" label="Highlight your own faction row" />
			<StorageSwitch path="settings.pages.faction.numberMembers" label="Add numbers to every member of faction" />
			<StorageSwitch path="settings.pages.faction.warFinishTimes" label="Show the finish time of wars" />
			<StorageSwitch path="settings.pages.faction.armoryWorth" label="Show total worth of faction armory" description="Requires faction API access." />
			<StorageSwitch path="settings.pages.faction.upgradeRequiredRespect" label="Show respect required for a faction upgrade" />
			<StorageSwitch
				path="settings.pages.faction.memberInfo"
				label="Show money and points balance of members"
				description="Requires faction API access."
			/>
			<StorageSwitch path="settings.pages.faction.quickItems" label="Quick items in the armory" />
			<StorageSwitch
				path="settings.pages.faction.showFactionSpy"
				label="Show spy details of members of a faction you are viewing"
				description="Only works if Stats Estimate is turned off for factions, wars and ranked wars."
				externalServices={["tornstats", "yata"]}
			>
				{#snippet titleAction()}
					<PriorityServiceConfiguration
						title="Faction Spies"
						services={[
							{
								name: "TornStats",
								pathEnabled: "settings.servicePreferences.factionSpies.tornstats.enabled",
								pathPriority: "settings.servicePreferences.factionSpies.tornstats.priority",
							},
							{
								name: "YATA",
								pathEnabled: "settings.servicePreferences.factionSpies.yata.enabled",
								pathPriority: "settings.servicePreferences.factionSpies.yata.priority",
							},
						]}
					/>
				{/snippet}
			</StorageSwitch>
			<StorageSwitch path="settings.pages.faction.totalChallengeContributions" label="Show total challenge contributions" />
			<StorageSwitch path="settings.pages.faction.warReportHighlight" label="Highlight yourself in war reports" />
			<StorageSwitch path="settings.pages.faction.rankedWarValue" label="Show the total rewards for ranked wars" />
			<StorageSwitch path="settings.pages.faction.stakeout" label="Show the option to stakeout a faction" />
			<StorageSwitch path="settings.pages.faction.warOnlineStatus" label="Count the members per status in a ranked war" />
		</PreferenceSettingGroup>

		<PreferenceSettingGroup title="Banking">
			<StorageSwitch path="settings.pages.faction.clickableBalances" label="Clickable balances" />
			<StorageSwitch path="settings.pages.faction.balanceWarning" label="Balance warning" />
		</PreferenceSettingGroup>

		<PreferenceSettingGroup title="CSV">
			<StorageSwitch path="settings.pages.faction.csvRankedWarReport" label="Ranked war report" />
			<StorageSwitch path="settings.pages.faction.csvWarReport" label="War report" />
			<StorageSwitch path="settings.pages.faction.csvRaidReport" label="Raid report" />
			<StorageSwitch path="settings.pages.faction.csvChainReport" label="Chain report" />
			<StorageSwitch path="settings.pages.faction.csvChallengeContributions" label="Challenge contributions" />
		</PreferenceSettingGroup>
	</PreferenceSectionCard>

	<PreferenceSectionCard title="OCs">
		<div class="grid gap-2">
			<StorageSwitch path="settings.pages.faction.highlightOwn" label="Highlight own OC" />

			<PreferenceSettingGroup title="OCs v1">
				<StorageSwitch path="settings.pages.faction.openOc" label="Open ready OCs" />
				<StorageSwitch path="settings.pages.faction.availablePlayers" label="Show amount of available players" />
				<StorageSwitch
					path="settings.pages.faction.recommendedNnb"
					label="Show recommended NNB per OC"
					description="Based on the known Torn forum formula."
				/>
				<StorageSwitch path="settings.pages.faction.ocNnb" label="Show a user's NNB" externalServices={["yata", "tornstats"]} />
				<StorageSwitch path="settings.pages.faction.ocTimes" label="Show OC times on the faction page" />
				<StorageSwitch path="settings.pages.faction.ocLastAction" label="Show last action on OC details" />
			</PreferenceSettingGroup>

			<PreferenceSettingGroup title="OCs v2">
				<StorageSwitch path="settings.pages.faction.warnCrime" label="Warn when joining a crime without passing the conditions" />
				<StorageSwitch path="settings.pages.faction.ocWeights" label="Display role weights for OC2 scenarios" externalServices={["tornprobability"]} />
				<StorageSwitch
					path="settings.pages.faction.submitScenarios"
					label="Anonymously submit OC2 scenario data"
					externalServices={["tornprobability"]}
				/>
			</PreferenceSettingGroup>
		</div>
	</PreferenceSectionCard>

	<PreferenceSectionCard title="Faction Member Inactivity Warning" description="Requires last action to be enabled.">
		{#snippet action()}
			<Button type="button" size="icon-xs" variant="outline" aria-label="Add faction inactivity warning" onclick={addFactionInactivityWarning}>
				<PlusIcon />
			</Button>
		{/snippet}

		{#if $settingsStore.factionInactivityWarning.length}
			<div class="space-y-1">
				{#each $settingsStore.factionInactivityWarning as warning, index (index)}
					<div class="border-border bg-background/60 grid gap-2 rounded-md border p-2 md:grid-cols-[1fr_3rem_28px]">
						<Input
							type="number"
							pattern="\d*"
							inputmode="numeric"
							class="with-number-wheel"
							min={0}
							value={getWarningDraft(warning)}
							placeholder="Days"
							oninput={(event) => updateFactionInactivityWarningDays(index, event.currentTarget.value)}
						/>
						<Input
							type="color"
							value={warning.color}
							oninput={(event) => updateFactionInactivityWarningField(index, "color", event.currentTarget.value)}
						/>
						<Button
							type="button"
							size="icon"
							variant="destructive"
							aria-label={`Remove ${warning.days === null ? "faction inactivity warning" : `${warning.days} day faction inactivity warning`}`}
							onclick={() => removeFactionInactivityWarning(index)}
						>
							<TrashIcon />
						</Button>
					</div>
				{/each}
			</div>
		{:else}
			<p class="border-border text-muted-foreground rounded-md border border-dashed p-2 text-center">No inactivity warnings configured.</p>
		{/if}
	</PreferenceSectionCard>
</div>
