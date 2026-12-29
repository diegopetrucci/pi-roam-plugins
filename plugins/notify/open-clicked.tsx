// After a click on a notification, the page shown in the Pi Roam app on this Mac goes to its session, as a link in the
// page does: what is typed in a session stays there, and Back returns.
import { isLoopback } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useLinks, useRegistry } from "@earendil-works/pi-roam/v1/web";
import { HostKeepsSignIn } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect } from "react";
import { ClickedSession } from "./contract.ts";

/** For the page's whole life, wherever it is. A browser's page, a phone's and another computer's never move. */
export function OpenClicked() {
	const inApp = useRegistry(HostKeepsSignIn) === true;
	return inApp && isLoopback(new URL(location.href)) ? <Following /> : null;
}

function Following(): null {
	const hold = useHeld(ClickedSession, {}, ["click"]);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const click = held?.data.click ?? undefined;
	const { overlap } = useAction(held);
	const links = useLinks();
	useEffect(() => {
		if (held === undefined || click === undefined) return;
		// The app comes forward with the click, before or after this: the window in front goes there, no other.
		const open = async () => {
			if (!document.hasFocus()) return;
			const taken = await overlap((ctx) => held.plain.take(click, ctx));
			if (taken.kind === "done" && taken.value) links.open({ kind: "workspace", workspace: click.session });
		};
		void open();
		addEventListener("focus", open);
		return () => removeEventListener("focus", open);
	}, [held, click, overlap, links]);
	return null;
}
