// Where Pi Roam makes no quote, as a later version might not, Reply still quotes the passage, as text.
import assert from "node:assert/strict";
import { it } from "node:test";
import { type ComposerValue, Composer as Editor } from "@earendil-works/elanor-react";
import { ids } from "@earendil-works/pi-roam/v1/testing";
import { componentPage } from "@earendil-works/pi-roam/v1/testing/component";
import { componentOf } from "@earendil-works/pi-roam/v1/web";
import { Composer } from "@earendil-works/pi-roam/v1/web/transcript";
import { waitFor } from "@testing-library/dom";
import { ReplyToSelection } from "../reply-button.tsx";

it("quotes as text without Pi Roam's composer", async () => {
	const page = await componentPage({
		builtIns: ["things", "transcript", "mentions", "preferences"],
		components: [componentOf(Composer, () => null, { replaces: true })],
	});
	let written: ComposerValue = [];
	const passage = "A long passage. ".repeat(20).trim();
	page.render(
		<div data-attach-drop="">
			<p data-transcript-markdown="">{passage}</p>
			<Editor.Root
				onValueChange={(value) => {
					written = value;
				}}
				toText={(value) => value.join("")}
			>
				<Editor.Prompt aria-label="Message" />
				<ReplyToSelection focus={() => {}} insert={() => {}} where={{ workspace: ids.workspace("w1") }} />
			</Editor.Root>
		</div>,
	);
	await page.screen.findByText(passage);
	getSelection()!.selectAllChildren(document.querySelector("[data-transcript-markdown]")!);
	await page.user.click(await page.screen.findByRole("button", { name: "Reply" }));
	await waitFor(() => assert.deepEqual(written, [`> ${passage}\n\n`]));
});
