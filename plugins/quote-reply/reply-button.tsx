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
import { CONVERSATION, elementAt, selectedPassage } from "./passage.ts";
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
			composer.insert(made.length > 0 ? made : `${quoted(markdown)}\n\n`, { startLine: true });
		}
		close();
		conversation.ownerDocument.getSelection()?.removeAllRanges();
		// In the press itself: iOS raises the keyboard for no other focus.
		composer.focus({ at: "caret" });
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

/** The passage selected in `conversation`, once the mouse button is up; `close` forgets it. */
function usePassage(conversation: Element, popup: { readonly current: Element | null }) {
	const [passage, setPassage] = useState<Passage>();
	useEffect(() => {
		const page = conversation.ownerDocument;
		const window = page.defaultView!;
		const listeners = new AbortController();
		const options = { signal: listeners.signal, capture: true, passive: true };
		let touch = false;
		let selecting = false;
		// From a press on Reply to its click: a tap can drop the selection in between.
		let pressing = false;
		let frame = 0;
		const read = () => {
			window.cancelAnimationFrame(frame);
			frame = window.requestAnimationFrame(() => {
				if (pressing) return;
				const range = selecting ? undefined : selectedPassage(conversation);
				setPassage(range === undefined ? undefined : { range, touch });
			});
		};
		page.addEventListener(
			"pointerdown",
			(event) => {
				pressing = popup.current?.contains(event.target as Node) === true;
				if (pressing) return;
				touch = event.pointerType === "touch";
				selecting = !touch && event.button === 0;
				read();
			},
			options,
		);
		const released = () => {
			selecting = false;
			read();
		};
		page.addEventListener("pointerup", released, options);
		page.addEventListener(
			"pointercancel",
			() => {
				pressing = false;
				released();
			},
			options,
		);
		page.addEventListener(
			"click",
			() => {
				pressing = false;
			},
			options,
		);
		page.addEventListener("selectionchange", read, options);
		page.addEventListener("scroll", read, options);
		window.addEventListener("resize", read, options);
		page.addEventListener("keydown", (event) => event.key === "Escape" && setPassage(undefined), options);
		return () => {
			listeners.abort();
			window.cancelAnimationFrame(frame);
		};
	}, [conversation, popup]);
	return { passage, close: useCallback(() => setPassage(undefined), []) };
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
	const view = scrollerOf(elementAt(range.startContainer)).getBoundingClientRect();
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
