// Where Pi Roam makes no quote, as a later version might not, Reply still quotes the passage, as text.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type ComposerValue, Composer as Editor } from "@earendil-works/elanor-react";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { componentOf } from "@earendil-works/pi-roam/v1/web";
import { Composer } from "@earendil-works/pi-roam/v1/web/transcript";
import { waitFor } from "@testing-library/dom";
import { useImperativeHandle } from "react";
import { ReplyToSelection } from "../reply-button.tsx";

const PASSAGE = "A long passage. ".repeat(20).trim();

/** Draws a message below an answer, with `hidden` as Pi Roam's composer; answers how to quote the answer. */
async function drawn(hidden: typeof Composer) {
	const page = await componentPage({
		builtIns: ["things", "transcript", "mentions", "preferences"],
		components: [componentOf(Composer, hidden, { replaces: true })],
		expectErrors: "a composer that can't be drawn",
	});
	const written: { value: ComposerValue } = { value: [] };
	page.render(
		<div data-attach-drop="" style={{ paddingTop: 100 }}>
			<p data-transcript-markdown="">{PASSAGE}</p>
			<Editor.Root
				onValueChange={(value) => {
					written.value = value;
				}}
				toText={(value) => value.join("")}
			>
				<Editor.Prompt aria-label="Message" />
				<ReplyToSelection focus={() => {}} insert={() => {}} where={{ workspace: ids.workspace("w1") }} />
			</Editor.Root>
		</div>,
	);
	await page.screen.findByText(PASSAGE);
	const reply = async () => {
		// As a press on the answer does: the message being written would take the selection back.
		(document.activeElement as HTMLElement).blur();
		getSelection()!.selectAllChildren(document.querySelector("[data-transcript-markdown]")!);
		await page.user.click(await page.screen.findByRole("button", { name: "Reply" }));
	};
	return { written, reply };
}

const never = () => {
	throw new Error("changed");
};

const AS_TEXT = `> ${PASSAGE}\n\n`;

it("quotes as text without Pi Roam's composer", async () => {
	const { written, reply } = await drawn(() => null);
	await reply();
	await waitFor(() => assert.deepEqual(written.value, [AS_TEXT]));
});

it("quotes as text once Pi Roam's composer fails, after it worked, and leaves the message as it was", async () => {
	let works = true;
	const { written, reply } = await drawn(({ footer, ref }) => {
		if (!works) throw new Error("changed");
		useImperativeHandle(ref, () => ({ quote: () => {}, fill: () => {}, insert: () => {} }));
		return (
			<Editor.Root defaultValue={["made by Pi Roam\n"]} toText={(value) => value.join("")}>
				{footer}
			</Editor.Root>
		);
	});
	await reply();
	await waitFor(() => assert.deepEqual(written.value, ["made by Pi Roam\n"]));
	works = false;
	await reply();
	await waitFor(() => assert.deepEqual(written.value, [`made by Pi Roam\n${AS_TEXT}`]));
	assert.match(document.querySelector("[aria-label=Message]")?.textContent ?? "gone", /^made by Pi Roam/);
});

it("quotes as text where Pi Roam's composer refuses every call", async () => {
	const { written, reply } = await drawn(({ ref }) => {
		useImperativeHandle(ref, () => ({ quote: never, fill: never, insert: never }));
		return null;
	});
	await reply();
	await waitFor(() => assert.deepEqual(written.value, [AS_TEXT]));
	await reply();
	await waitFor(() => assert.deepEqual(written.value, [AS_TEXT + AS_TEXT]));
});
