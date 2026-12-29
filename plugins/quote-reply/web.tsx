// The page: every composer watches for a selection in the answers above it.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { composerPart } from "@earendil-works/pi-roam/v1/web/transcript";
import { messages } from "./messages.ts";
import { quoteReplyPlugin } from "./plugin.ts";
import { ReplyToSelection } from "./reply-button.tsx";

export default defineFacet((_host, self) => {
	// The row below the composer: unlike the other slots, a part there takes no place from another plugin's on a phone.
	composerPart(self, { slot: "below", part: quoteReplyPlugin.id("reply"), component: ReplyToSelection });
	self.contribute(Translations, messages.translations);
});
