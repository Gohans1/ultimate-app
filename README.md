# Ultimate app

One light Windows program for everything I need on my computer. The same app is in a window, on a web page for another computer, and on the phone, and an AI agent or a command line can do whatever a button does. Written in [Blood](https://github.com/anomalyco/blood). Working title.

## What is in it

- **Notes**: the Markdown files on this computer, to read and to write anywhere. It shows what somebody else changed, joins conflicts, and keeps text that was typed without a connection.
- **League**: accepts matches of League of Legends, and bans and picks in Arena.
- **System**: processor, memory, graphics, disks, network, temperatures, processes, services and what starts with Windows.
- **Power**: shut down, restart or sleep, now or at a time.
- **Screen**: its brightness, for browsing and for games.
- **Localhost**: every server on this computer, with a button to share it on Tailscale.
- **Slice Player**: your music, from YouTube links and files, with playlists, mixes and slices: parts of a song that play like songs. It plays on the computer, or on the phone or browser that asks for it.
- **Colour**: take a colour from the screen.
- **Draw and capture**: draw on the screen, and drag over a part of it to paste it as a picture, with the drawing or without one. The drawing is there again the next time.
- **Clipboard**: everything that was copied, to be copied again. Only on the computer itself.
- **Sandbox**: sand, water, lava, fire and more, poured over whatever is on the screen. Only on the computer itself.
- **Films**: the films of Blood Studio on this computer, each a press away, and whether its links work.
- **Lumen**: a studio with a bust and lamps, to learn how a portrait is lit.

## Build and run

Needs Windows and Blood 0.0.23.

```sh
blood run build.main     # out/ultimate: the program, its fonts and its web page
out/ultimate/ultimate.exe open
```

Every finished change ends with `blood run build.main -- install`: it checks, tests and builds, and only when all of that is good does the result replace the program that the desktop and the start of Windows open.

`ultimate list` shows what the command line can do, and `ultimate mcp` is the server for an agent. Another device needs a code from Settings, Devices. The program listens on this computer only; Tailscale brings its page to the other devices.

`blood run build.main -- public` makes the other page: only the games that are marked as public, for any web server. There are none yet.

Slice Player loads links with `yt-dlp` and reads some kinds of files with `ffmpeg`, when they are on the PATH. `ultimate music.tools` says whether they are.

`blood test` and `blood lint` check everything. No test shuts a computer down or touches a real League: they run on fakes.

## Layout

| Folder | What |
|---|---|
| `apps/<name>` | one mini app each: `api` its actions, `engine` the work, `face` its pages as data; Lumen and Slice Player draw themselves |
| `apps/catalogue` | the list of the mini apps, which the sidebar, the search and the builds read |
| `core` | actions, storage, server, access and client, shared by all mini apps |
| `ui` | the design, and what draws a face in the window and on the page |
| `win` | what Windows offers, as Blood services |
| `programs` | the programs that are built |
| `tools` | the build, the fonts and the tables |

How it fits together: [docs/architecture.md](docs/architecture.md). Games: [docs/games.md](docs/games.md). Measured numbers: [docs/benchmarks.md](docs/benchmarks.md).

## What is not Blood

| File | Why |
|---|---|
| `programs/page/page.js`, `note.js` | A browser hands events, sockets and its page only to JavaScript. They decide nothing: Blood says what to change. |
| `apps/music/web/site` | The canvas, fingers, keys and files of Slice Player on a page, and the sound of its songs. What to draw, which song, from where and how loud is decided in Blood. |
| `programs/page/worker.js` | A notification reaches a closed page only through a service worker. |
| `apps/lumen/web/lumen.js`, `bridge.js` | WebGL, pointers and the two canvases of Lumen on a page. What to draw and what a hand means is decided in Blood. |
| `apps/lumen/scene/glsl` | The shaders. A graphics card takes only GLSL here. |
| `ui/web/page.css`, `tools/build/public.css` | The looks of a page. The colours and sizes in them come from Blood. |
| `tools/build/sample/orbs/web/game.js` | The sample game that proves the public build; it is in no program. |
| `tools/fonts/build.py` | Cuts the fonts with fontTools. Not needed to build the program. |
| `vendor/ui` | Blood's own window library, with its C host and the few changes in [PATCHES.md](vendor/ui/PATCHES.md). |

The licences of everything that others made are in [licenses](licenses).
