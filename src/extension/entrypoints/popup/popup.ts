import { findElement } from "@common/utilities/dom/find-elements";
import MembershipGate from "@svelte/components/rising/MembershipGate.svelte";
import "@svelte/app.css";
import { mount } from "svelte";
import Popup from "./Popup.svelte";

mount(MembershipGate, { props: { page: Popup }, target: findElement("#app") });
