# Changelog

Notable user-facing changes to this package are listed here, newest first.

## [0.1.0] - 2027-01-02

- First release. In a project with a `.gnosis` folder, agents follow the guidance of [gnosis](https://github.com/skorokithakis/gnosis) by Stavros Korokithakis: they look up the project's decisions before they change something, and **record new ones without asking first**. You see new entries in the diff.
- It is on after the install. In a project without `.gnosis`, nothing is recorded until you ask an agent to start.
- It needs the `gn` command, which you install yourself. To turn the plugin off, open **Settings → Agent tools → Gnosis**.
