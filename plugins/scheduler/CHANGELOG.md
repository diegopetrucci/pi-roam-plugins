# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.1.4] - 2027-01-01

- Scheduled prompts now give their date in words, such as "Thursday, 31 December 2026 at 21:45 (Europe/Berlin, UTC+01:00)". Before, it was "2026-12-31T21:45+01:00[Europe/Berlin]".
- The README now shows a picture of the plugin.

## [0.1.3] - 2026-12-31

- No changes to the plugin. Its README now tells users of the Mac app to install from the `release` branch, which follows the latest release.

## [0.1.2] - 2026-12-29

- Fixed: if the computer's clock was set back while a scheduled prompt was being sent, no schedule ran after that until that one was changed or deleted, or Pi restarted.

## [0.1.1] - 2026-12-28

- README only: says how to install it with the Mac app. No behavior change.

## [0.1.0] - 2026-12-25

- First release. A schedule sends a prompt to its session's agent at a set time, on the days you choose, in the time zone you choose.
- You can edit a schedule, turn it off or run it now, and see its next run and how the last one went.
- If your Pi was off, a schedule that missed runs runs once when it starts again.
- Agents can make, read and change schedules.
