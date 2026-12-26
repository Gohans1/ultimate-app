# Ultimate app

One light Windows program for everything I need on my computer, also usable from a phone, a command line and an AI agent. Written in [Blood](https://github.com/anomalyco/blood).

Working title. Nothing to run yet.

## Layout

| Folder | What |
|---|---|
| `apps/<name>` | one mini app each: `engine` does the work, `client` holds the state, `view` draws it |
| `core` | actions, storage, server and access, shared by all mini apps |
| `ui` | design system, shell and editor |
| `win` | what Windows offers, as Blood services |
| `programs` | the programs that are built |

Measured numbers: [docs/benchmarks.md](docs/benchmarks.md).
