// The Reply button beside a passage selected in an answer. It is a part of the composer it writes into, so a reader who
// can't write has none, and each pane's button writes into that pane's message.
import { Button, Composer } from "@earendil-works/elanor-react";
import type { MentionWhere } from "@earendil-works/pi-roam/v1/mentions";
import { ReplyIcon, useMessages } from "@earendil-works/pi-roam/v1/web";
import type { ComposerButtonProps } from "@earendil-works/pi-roam/v1/web/transcript";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { markdownOf, quoted } from "./markdown.ts";
import { messages } from "./messages.ts";
import { ANSWER, CONVERSATION, elementAt, selectedPassage } from "./passage.ts";
import styles from "./reply-button.module.css";
import { useRoamQuote } from "./roam-quote.tsx";

export function ReplyToSelection({ where }: ComposerButtonProps) {
	const [conversation, setConversation] = useState<Element | null>();
	const find = useCallback((mark: HTMLElement | null) => {
		if (mark !== null) setConversation(mark.closest(CONVERSATION));
	}, []);
	// Drawn once, to find the conversation: anything left here would give the row below the composer a height.
	if (conversation === undefined) return <span ref={find} />;
	return conversation === null ? null : <ReplyButton conversation={conversation} where={where} />;
}

function ReplyButton(props: { readonly conversation: Element; readonly where: MentionWhere }) {
	const { conversation, where } = props;
	const { t } = useMessages(messages);
	const composer = Composer.useActions();
	const { hidden, quote } = useRoamQuote(where);
	const popup = useRef<HTMLDivElement>(null);
	const { passage, close } = usePassage(conversation, popup);
	useLayoutEffect(() => {
		if (popup.current !== null && passage !== undefined) place(popup.current, passage);
	}, [passage]);
	if (passage === undefined) return null;
	const reply = () => {
		const markdown = markdownOf(passage.range);
		if (markdown !== "") {
			const made = quote(markdown);
			// At the end: at the caret it would replace what is selected in the message.
			composer.insert(made.length > 0 ? made : `${quoted(markdown)}\n\n`, { at: "end", startLine: true });
		}
		close();
		conversation.ownerDocument.getSelection()?.removeAllRanges();
		// In the press itself: iOS raises the keyboard for no other focus.
		composer.focus({ at: "end" });
	};
	return createPortal(
		<div className={styles.popup} data-quote-reply="" ref={popup}>
			{hidden}
			{/* The press must leave the selection as it is. */}
			<Button
				hierarchy="tertiary"
				iconStart={<ReplyIcon />}
				onClick={reply}
				onMouseDown={(event) => event.preventDefault()}
			>
				{t("reply")}
			</Button>
		</div>,
		conversation.ownerDocument.body,
	);
}

/** A selected passage; `touch`: selected with a finger. A new object each time it may have moved on the screen. */
type Passage = { readonly range: Range; readonly touch: boolean };

/** How often the selection is looked at after a touch, and for how long after the last touch or change. */
const LOOK_MS = 250;
const LOOKING_MS = 10_000;

/** The passage selected in `conversation`, once the mouse button is up; `close` forgets it. */
function usePassage(conversation: Element, popup: { readonly current: Element | null }) {
	const [passage, setPassage] = useState<Passage>();
	useEffect(() => {
		const page = conversation.ownerDocument;
		const window = page.defaultView!;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, capture: true, passive: true };
		// An iPhone can tell the page of a touch's start and then of nothing more, neither its end nor what it selected.
		// So a touch starts looking at the selection now and then, and only a mouse's drag holds the button back.
		let touch = false;
		let dragging = false;
		// From a press on Reply to its click: a tap can drop the selection in between.
		let pressing = false;
		let frame = 0;
		let looking = 0;
		let changedAt = 0;
		// Escape puts Reply away until something else is selected.
		let dismissed = false;
		let shown: Range | undefined;
		const show = (range: Range | undefined) => {
			shown = range;
			setPassage(range === undefined ? undefined : { range, touch });
		};
		const update = () => {
			if (!pressing) show(dragging || dismissed ? undefined : selectedPassage(conversation));
		};
		const read = () => {
			window.cancelAnimationFrame(frame);
			frame = window.requestAnimationFrame(update);
		};
		const look = () => {
			if (performance.now() - changedAt > LOOKING_MS) {
				stopLooking();
				// A press whose click never came ends here too.
				pressing = false;
				update();
				return;
			}
			if (pressing) return;
			const range = dismissed ? undefined : selectedPassage(conversation);
			if (sameRange(range, shown)) return;
			changedAt = performance.now();
			show(range);
		};
		const startLooking = () => {
			changedAt = performance.now();
			if (looking === 0) looking = window.setInterval(look, LOOK_MS);
		};
		const stopLooking = () => {
			window.clearInterval(looking);
			looking = 0;
		};
		const pressed = (event: PointerEvent) => {
			const target = event.target as Node;
			pressing = popup.current?.contains(target) === true;
			if (pressing) {
				if (event.pointerType === "touch") startLooking();
				// What is selected may have changed since it was last looked at. Nothing selected may be the tap's own doing.
				const range = selectedPassage(conversation);
				if (range !== undefined || page.getSelection()?.isCollapsed === false) show(range);
				return;
			}
			touch = event.pointerType === "touch";
			dragging = !touch && event.button === 0;
			dismissed = false;
			if (touch && conversation.contains(target)) startLooking();
			read();
		};
		const released = () => {
			dragging = false;
			read();
		};
		const canceled = () => {
			pressing = false;
			released();
		};
		const clicked = () => {
			pressing = false;
		};
		const changed = () => {
			dismissed = false;
			read();
		};
		const typed = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || shown === undefined) return;
			dismissed = true;
			show(undefined);
		};
		page.addEventListener("pointerdown", pressed, options);
		page.addEventListener("pointerup", released, options);
		page.addEventListener("pointercancel", canceled, options);
		page.addEventListener("click", clicked, options);
		page.addEventListener("selectionchange", changed, options);
		page.addEventListener("scroll", read, options);
		window.addEventListener("resize", read, options);
		page.addEventListener("keydown", typed, options);
		return () => {
			listeners.abort();
			window.cancelAnimationFrame(frame);
			stopLooking();
		};
	}, [conversation, popup]);
	return { passage, close: useCallback(() => setPassage(undefined), []) };
}

function sameRange(a: Range | undefined, b: Range | undefined): boolean {
	return (
		a?.startContainer === b?.startContainer &&
		a?.startOffset === b?.startOffset &&
		a?.endContainer === b?.endContainer &&
		a?.endOffset === b?.endOffset
	);
}

const GAP = 8;

/**
 * Puts `popup` above the passage's first line, or below its last where there is no room above. For a finger it is in the
 * lower corner of the transcript: the system shows its own menu and handles at the selection.
 */
function place(popup: HTMLElement, { range, touch }: Passage): void {
	const lines = [...range.getClientRects()].filter(({ width, height }) => width > 0 && height > 0);
	const first = lines[0];
	const last = lines.at(-1);
	// From the answer on: a code block or a table in it scrolls by itself.
	const start = elementAt(range.startContainer);
	const view = scrollerOf(start.closest(ANSWER) ?? start).getBoundingClientRect();
	const shown = first !== undefined && last !== undefined && last.bottom > view.top && first.top < view.bottom;
	popup.style.visibility = shown ? "visible" : "hidden";
	if (!shown) return;
	const { width, height } = popup.getBoundingClientRect();
	const above = first.top - GAP - height;
	const line = above >= view.top ? first : last;
	const top = touch ? view.bottom : above >= view.top ? above : last.bottom + GAP;
	const left = touch ? view.left : line.left + (line.width - width) / 2;
	popup.style.top = `${clamp(top, view.top + GAP, view.bottom - GAP - height)}px`;
	popup.style.left = `${clamp(left, view.left + GAP, view.right - GAP - width)}px`;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** The nearest element around `element` that scrolls up and down. */
function scrollerOf(element: Element): Element {
	for (let at = element.parentElement; at !== null; at = at.parentElement) {
		if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
	}
	return element.ownerDocument.documentElement;
}
