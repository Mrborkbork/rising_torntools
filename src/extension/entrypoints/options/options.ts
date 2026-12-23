import { findElement } from "@common/utilities/dom/find-elements";
import MembershipGate from "@svelte/components/rising/MembershipGate.svelte";
import { mount } from "svelte";
import Options from "./Options.svelte";

mount(MembershipGate, { props: { page: Options }, target: findElement("#app") });
