<script lang="ts">
	import { Button } from "@svelte/components/ui/button";
	import { onMount } from "svelte";
	import type { Component } from "svelte";
	import { browser } from "wxt/browser";
	import { hasAccess, RISING_LINK_PAGE } from "@/membership/membership";
	import { getMembershipLink, onMembershipChange } from "@/membership/membership-storage";

	/** The page to show members. Mounted only once access is known, so its own start-up order stays intact. */
	const { page: Page }: { page: Component } = $props();

	let access = $state<boolean | null>(null);

	onMount(() => {
		void getMembershipLink().then((link) => (access = hasAccess(link, Date.now())));

		return onMembershipChange((link) => (access = hasAccess(link, Date.now())));
	});

	function openLinkPage() {
		void browser.tabs.create({ url: RISING_LINK_PAGE });
	}
</script>

{#if access}
	<Page />
{:else if access === false}
	<div class="dark bg-background text-foreground mx-auto w-[360px] max-w-full space-y-3 p-5 text-center">
		<img class="mx-auto size-16" src="/images/icon_128.png" alt="" />
		<h1 class="text-primary text-lg font-bold">The Rising</h1>
		<p class="text-sm">This extension is for members of The Rising. Link it to your account on the faction site to switch it on.</p>
		<Button class="w-full" onclick={openLinkPage}>Link on the faction site</Button>
		<p class="text-muted-foreground text-xs">Sign in there, press "Link this browser", then refresh your Torn tabs.</p>
	</div>
{/if}
