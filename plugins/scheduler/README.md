# Scheduler

A Pi Roam plugin that sends a prompt to a session's agent at a set time, on the days you choose.

![On the left, a schedule with its prompt, its time and its days, and when it ran last and runs next. On the right, the session: the prompt arrived under the schedule's name, and the agent answered it.](https://raw.githubusercontent.com/diegopetrucci/pi-roam-plugins/main/docs/images/scheduler.png)

## Install

```bash
pi-roam plugin install npm:pi-roam-scheduler
```

You can also paste `npm:pi-roam-scheduler` into **Add plugin** on the Plugins page.

**Using the Mac app?** It [can't install from npm yet](https://github.com/diegopetrucci/pi-roam-plugins/issues/4). Paste `git:github.com/diegopetrucci/pi-roam-plugins@release` into **Add plugin** instead. This installs the whole collection and follows its latest release.

## Use

Add a **Schedule** to a session and fill in its prompt, time, days and time zone. Or ask the session's agent, for example "every weekday at 08:30, summarise my open pull requests".

Each run sends the prompt to the session's main agent, under the schedule's name. The agent answers in the session, with the model, folder and tools it has there. If the agent is busy, the prompt waits for it to finish.

The schedule's view shows the next run and how the last one went. There you can edit the schedule, turn it off, or run it now.

## Good to know

- Schedules run only while your Pi is running. If runs were missed, the schedule runs once when Pi starts again, however many it missed.
- The time follows the clock in the schedule's time zone, so 08:30 stays 08:30 when daylight saving time starts or ends.
- "Last run: sent" means that the session took the prompt, not that the agent finished the work.
- A schedule that fails isn't retried until its next time. A schedule in an archived session fails until you restore the session.
- Every run uses your model's tokens, with nobody watching. Say in the prompt what the agent may and may not do.
- People and agents who are Editors of a session can add and change its schedules.

## Agent tools

`scheduler__schedule__make`, `scheduler__schedule__read` and `scheduler__schedule__change`, called from code mode. To delete a schedule, remove it from the session.
