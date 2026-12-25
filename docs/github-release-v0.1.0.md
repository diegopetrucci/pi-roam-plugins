The first release of my Pi Roam plugins, with one plugin: `scheduler`, which sends a prompt to a session's agent at a set time.

## Highlights

- **`scheduler`** ([#1](https://github.com/diegopetrucci/pi-roam-plugins/pull/1)): add a **Schedule** to a session with a prompt, a time, days and a time zone, or ask the session's agent to make one. Each run sends the prompt to that session's agent, which answers there.
- **Missed runs:** schedules run only while your Pi is running. If runs were missed, the schedule runs once when Pi starts again.
- **Before you use it:** every run uses your model's tokens with nobody watching, so say in the prompt what the agent may and may not do. A failed run isn't retried until the schedule's next time.
- **Requires** Pi Roam 1.10.0 or later.

## Packages

- `pi-roam-scheduler@0.1.0`
- `pi-roam-plugins@0.1.0`

## Install

```bash
pi-roam plugin install npm:pi-roam-plugins
```

To install only the scheduler, use `npm:pi-roam-scheduler` instead. Install one or the other: Pi Roam refuses a plugin that two sources provide.

<!-- prepare-release:packages [["pi-roam-scheduler","0.1.0"],["pi-roam-plugins","0.1.0"]] -->
