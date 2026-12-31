// After a click on a notification, the page shown in the Pi Roam app on this Mac goes to its session, as a link in the
// page does. Leaving a page can lose what was typed in it. So only one known to lose nothing moves by itself, home or a
// conversation with nothing else open; any other stays, and offers to go.
import { Notice } from "@earendil-works/elanor-react";
import { isLoopback, type WorkspaceId } from "@earendil-works/pi-roam/v1";
import {
	type Links,
	useAction,
	useHeld,
	useLinks,
	useMessages,
	useRegistry,
	useScreenId,
} from "@earendil-works/pi-roam/v1/web";
import { HostKeepsSignIn } from "@earendil-works/pi-roam/v1/web/chrome";
import { useEffect, useRef, useState } from "react";
import { ClickedSession } from "./contract.ts";
import { messages } from "./messages.ts";

/** Longer than the server takes to answer and a page to open. After that the person may be doing something else. */
const ANSWER_MS = 3_000;

/** How long a page without the focus leaves the click to one with it. */
const UNFOCUSED_MS = 1_000;

/** A workspace's address, with no thing in it, no settings and no part of an app. */
const WORKSPACE = /^\/w(?:\/[0-9a-f-]{36})+$/;
/** What draws a session's conversation there. */
const CONVERSATIONS = ["app=pi.coding.app", "view=pi.transcript.session"];
/** The message to an agent, with its text field. Pi Roam keeps what is typed there as a draft. */
const COMPOSER = "[data-composer]";
/** Whatever the coding app shows beside or instead of a conversation: each is another plugin's, and none says what it holds. */
const OTHER_VIEWS = "[data-coding-view], [data-coding-hosted]";
const OTHER_PARTS =
	'input, textarea, select, iframe, [contenteditable]:not([contenteditable="false"]), dialog[open], [role="dialog"], [role="alertdialog"]';

/** Whether `element` is another view, a field or a dialog, or keeps its inside to itself, as a code editor does. */
const isOtherPart = (element: Element): boolean =>
	element.matches(OTHER_VIEWS) ||
	element.matches(OTHER_PARTS) ||
	element.shadowRoot !== null ||
	element.localName.includes("-");

/** What the page shows, by its address: anything it doesn't know is `other`. */
function shown(): "home" | "conversation" | "other" {
	const { pathname, search } = location;
	const by = search.slice(1);
	if (pathname === "/") return by === "" || by === "app=pi.home.app" ? "home" : "other";
	return WORKSPACE.test(pathname) && CONVERSATIONS.includes(by) ? "conversation" : "other";
}

const hasComposer = (): boolean => document.querySelector(COMPOSER) !== null;

/** Whether the page shows home or a conversation, with nothing beside it that could hold a person's work. */
const isSafeToLeave = (): boolean =>
	(shown() === "home" || (shown() === "conversation" && hasComposer())) &&
	[...document.body.querySelectorAll("*")].every(
		(element) => !isOtherPart(element) || element.closest(COMPOSER) !== null,
	);

/** Goes to `session` in the app that shows sessions, not in the one on screen: Home would show itself again. */
const openIn = (links: Links, session: WorkspaceId): void =>
	links.open({ kind: "workspace", workspace: session }, { kind: "default" });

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
	const screenNow = useRef(screen);
	useEffect(() => {
		screenNow.current = screen;
	}, [screen]);
	const [offered, offer] = useState<WorkspaceId>();
	useEffect(() => {
		if (held === undefined || click === undefined) return;
		const open = async (isInFront: () => boolean) => {
			if (!isInFront()) return;
			const before = screenNow.current;
			const asked = performance.now();
			const taken = await overlap((ctx) => held.plain.take(click, ctx));
			if (taken.kind !== "done" || !taken.value) return;
			const isStillHere = () => isInFront() && screenNow.current === before && performance.now() - asked < ANSWER_MS;
			// A conversation that just opened, as after the click opened the app.
			while (isStillHere() && shown() === "conversation" && !hasComposer()) {
				await new Promise((done) => setTimeout(done, 50));
			}
			if (isStillHere() && isSafeToLeave()) {
				offer(undefined);
				openIn(links, click.session);
			} else offer(click.session);
		};
		// The app comes forward with the click, before or after this. The page with the focus goes to the session; when none
		// has taken the click within a second, the first one that can be seen does. Its window may be behind another: a page
		// can't bring it forward.
		const hasFocus = () => document.hasFocus();
		const onFocus = () => void open(hasFocus);
		onFocus();
		addEventListener("focus", onFocus);
		const later = setTimeout(() => void open(() => document.visibilityState === "visible"), UNFOCUSED_MS);
		return () => {
			removeEventListener("focus", onFocus);
			clearTimeout(later);
		};
	}, [held, click, overlap, links]);
	if (offered === undefined) return null;
	const go = () => {
		offer(undefined);
		openIn(links, offered);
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
