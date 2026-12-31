// The passage a person selected in one answer.

// Pi Roam has no API for this. If a later version renames one of these attributes, Reply no longer shows.
/** A conversation: its transcript and its composer. */
export const CONVERSATION = "[data-attach-drop]";
/** The text of an answer, or of another agent's message. What people write is drawn without it. */
export const ANSWER = "[data-transcript-markdown]";

/** The passage selected in one answer of `conversation`; none for any other selection. */
export function selectedPassage(conversation: Element): Range | undefined {
	const selection = conversation.ownerDocument.getSelection();
	if (selection === null || selection.rangeCount === 0 || selection.isCollapsed) return undefined;
	const range = selection.getRangeAt(0).cloneRange();
	const answer = elementAt(range.startContainer).closest(ANSWER);
	if (answer === null || answer.closest(CONVERSATION) !== conversation) return undefined;
	if (!answer.contains(range.endContainer)) {
		// A triple click on the last paragraph ends its selection at the start of what follows the answer.
		const after = range.cloneRange();
		after.setStart(answer, answer.childNodes.length);
		if (after.toString().trim() !== "") return undefined;
		range.setEnd(answer, answer.childNodes.length);
	}
	return range.toString().trim() === "" ? undefined : range;
}

export function elementAt(node: Node): Element {
	return node instanceof Element ? node : node.parentElement!;
}
