import { findElement } from "@common/utilities/dom/find-elements";
import MembershipGate from "@svelte/components/rising/MembershipGate.svelte";
import { mount } from "svelte";
import Targets from "./Targets.svelte";

mount(MembershipGate, { props: { page: Targets }, target: findElement("#app") });
