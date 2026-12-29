// After a click on a notification, the page shown in the Pi Roam app on this Mac goes to its session, as a link in the
// page does. Leaving a page loses what was typed in it, but for a message to an agent, which is kept as a draft: a page
// with anything else to fill in stays, and offers to go.
import { Notice } from "@earendil-works/elanor-react";
import { isLoopback, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import { useAction, useHeld, useLinks, useMessages, useRegistry, useScreenId } from "@earendil-works/pi-roam/v1/web";
import { HostKeepsSignIn } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect, useRef, useState } from "react";
import { ClickedSession } from "./contract.ts";
import { messages } from "./messages.ts";

/** Longer than the server takes to answer. After that the person may be doing something else. */
const ANSWER_MS = 3_000;

const TO_FILL_IN =
	'input, textarea, select, iframe, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="alertdialog"]';

/** Whether the page has nothing to fill in but messages to agents. */
const onlyMessages = (): boolean =>
	[...document.querySelectorAll(TO_FILL_IN)].every((field) => field.closest("[data-composer]") !== null);

/** For the page's whole life, wherever it is. A browser's page, a phone's and another computer's never move. */
export function OpenClicked() {
	const inApp = useRegistry(HostKeepsSignIn) === true;
	return inApp && isLoopback(new URL(location.href)) ? <Following /> : null;
}

function Following() {
	const hold = useHeld(ClickedSession, {}, ["click"]);
	const held = hold.kind === "ready" ? hold.held : undefined;
	const click = held?.data.click ?? undefined;
	const { overlap } = useAction(held);
	const links = useLinks();
	const { t } = useMessages(messages);
	const screen = useScreenId();
	const shown = useRef(screen);
	useEffect(() => {
		shown.current = screen;
	}, [screen]);
	const [offered, offer] = useState<WorkspaceId>();
	useEffect(() => {
		if (held === undefined || click === undefined) return;
		// The app comes forward with the click, before or after this: the window in front goes there, no other.
		const open = async () => {
			if (!document.hasFocus()) return;
			const before = shown.current;
			const asked = performance.now();
			const taken = await overlap((ctx) => held.plain.take(click, ctx));
			if (taken.kind !== "done" || !taken.value) return;
			const here = document.hasFocus() && shown.current === before && performance.now() - asked < ANSWER_MS;
			if (here && onlyMessages()) {
				offer(undefined);
				links.open({ kind: "workspace", workspace: click.session });
			} else offer(click.session);
		};
		void open();
		addEventListener("focus", open);
		return () => removeEventListener("focus", open);
	}, [held, click, overlap, links]);
	if (offered === undefined) return null;
	const go = () => {
		offer(undefined);
		links.open({ kind: "workspace", workspace: offered });
	};
	return (
		<div
			style={{
				position: "fixed",
				insetInlineEnd: 16,
				top: 72,
				maxWidth: "min(28rem, calc(100vw - 32px))",
				zIndex: 1,
			}}
		>
			<Notice.Root key={offered} onClose={() => offer(undefined)}>
				<Notice.Icon />
				<Notice.Title>{t("openClicked")}</Notice.Title>
				<Notice.Actions>
					<Notice.Action onClick={go}>{t("open")}</Notice.Action>
				</Notice.Actions>
				<Notice.Close />
			</Notice.Root>
		</div>
	);
}
