// A quote as Pi Roam's own Quote button makes it: a short one as text, a long one as a chip. Only the view that places a
// composer can have it quote, so a second composer, never seen, takes the quote and what it then holds goes into the
// message. The chip is Pi Roam's own that way, whatever it looks like in a later version.
import { type ComposerActions, type ComposerValue, Composer as Editor } from "@earendil-works/elanor-react";
import type { MentionWhere } from "@earendil-works/pi-roam/v1/mentions";
import { Composer, type ComposerHandle } from "@earendil-works/pi-roam/v1/web/transcript";
import { type ReactNode, type RefObject, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { quoteReplyPlugin } from "./plugin.ts";

/**
 * `quote` answers `markdown` as a quote for the message, or nothing where Pi Roam can't make it. Called in an event's
 * handler, with `hidden` drawn beside.
 */
export function useRoamQuote(where: MentionWhere): {
	readonly hidden: ReactNode;
	readonly quote: (markdown: string) => ComposerValue;
} {
	const [open, setOpen] = useState(false);
	const handle = useRef<ComposerHandle>(null);
	const editor = useRef<ComposerActions>(null);
	const quote = (markdown: string): ComposerValue => {
		try {
			flushSync(() => setOpen(true));
			// Its draft is kept like any other: empty before, in case a page went in between, and after.
			handle.current?.fill("");
			handle.current?.quote({ kind: "answer", key: crypto.randomUUID(), markdown });
			const value = editor.current?.getValue() ?? [];
			handle.current?.fill("");
			return value;
		} catch (error) {
			reportError(error);
			return [];
		} finally {
			flushSync(() => setOpen(false));
		}
	};
	const hidden = open ? (
		<div hidden inert>
			<Composer
				draft={quoteReplyPlugin.id("scratch")}
				footer={<ReachEditor to={editor} />}
				ref={handle}
				send={() => Promise.reject(new Error("This composer sends nothing"))}
				slots={[]}
				where={where}
			/>
		</div>
	) : null;
	return { hidden, quote };
}

function ReachEditor({ to }: { readonly to: RefObject<ComposerActions | null> }) {
	to.current = Editor.useActions();
	return null;
}
