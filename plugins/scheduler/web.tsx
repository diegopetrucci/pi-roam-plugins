// The schedule on the page: the kind's title and icon, its make form, its view and its texts.
import { defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { CalendarMonthIcon, thingPage } from "@earendil-works/pi-roam/v1/web";
import { ScheduleKind, ScheduleView } from "./contract.ts";
import { messages } from "./messages.ts";
import { ScheduleMake } from "./schedule-make.tsx";
import { SCHEDULE_READ, ScheduleScreen } from "./schedule-view.tsx";

export default defineFacet((_host, self) => {
	thingPage(self, ScheduleKind, {
		title: messages.message("kindTitle"),
		icon: CalendarMonthIcon,
		make: { component: ScheduleMake },
		views: [
			{
				id: ScheduleView,
				title: messages.message("view"),
				area: "main",
				component: ScheduleScreen,
				read: SCHEDULE_READ,
			},
		],
	});
	self.contribute(Translations, messages.translations);
});
