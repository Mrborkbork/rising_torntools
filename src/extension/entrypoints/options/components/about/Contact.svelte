<script lang="ts">
	import { Button } from "@svelte/components/ui/button";
	import { onMount } from "svelte";
	import { browser } from "wxt/browser";
	import { RISING_LINK_PAGE, RISING_SITE } from "@/membership/membership";
	import { getMembershipLink, setMembershipLink } from "@/membership/membership-storage";
	import ContactLink from "./ContactLink.svelte";

	let linkedAs = $state("");

	onMount(async () => {
		linkedAs = (await getMembershipLink())?.name ?? "";
	});
</script>

<section class="border-border bg-card rounded-lg border px-3 py-2">
	<h2 class="text-lg font-bold">The Rising</h2>

	<div class="mt-2 space-y-2">
		<p>
			Linked to the <ContactLink href={RISING_SITE}>faction site</ContactLink> as <b>{linkedAs}</b>. New versions and install help are on the
			<ContactLink href={RISING_LINK_PAGE}>extension page</ContactLink>.
		</p>
		<Button size="sm" variant="outline" onclick={() => setMembershipLink(null)}>Unlink this browser</Button>
		<p>
			Something broken? Tell The Rising's leadership, not the TornTools team: this is our own modified version and they can't support it. A screenshot of
			the problem helps.
		</p>
		<p>
			Built on <ContactLink href="https://github.com/Mephiles/torntools_extension">TornTools</ContactLink> and licensed under the GNU General Public
			Licence. Our source code is on <ContactLink href="https://github.com/Mrborkbork/rising_torntools">GitHub</ContactLink>. How your data is handled is
			described <ContactLink href={browser.runtime.getURL("/tos.html")}>here</ContactLink>.
		</p>
	</div>
</section>
