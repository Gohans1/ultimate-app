# Benchmarks

What this app weighs and how fast it is, measured with one tool, in the same rounds, on the same PC, with what is slow in the same tables as what is fast.

**Status: first full pass, 27 December 2026.** Every number below was measured by `tools/bench` (commit `2b5a60f`) on the night of 26–27 December. The PC was shared with other sessions' agents while it ran (the processor was 30–70 % busy, recorded beside every run), so these are real measurements but not yet from a quiet PC. No second night has confirmed them yet; until it does, read them as a first full pass, not as final numbers. The host and compiler numbers are for `ultimate.exe` at `ce4a73a`, the notes program at `2980fb8`.

Machine: Intel Core i5-14600KF (20 threads), 32 GB, NVIDIA GeForce RTX 3060, Windows 11 build 26300, power plan Balanced, 1920 × 1080 at 60 Hz. Blood 0.0.23, release builds.

Memory comes in three numbers. *Private working set*: what only this program holds in RAM. *Working set*: the same plus Windows files that other programs share. *Committed*: what Windows has promised to the program, used or not. For a program with several processes, the numbers are the sum over all of them.

## At a glance

- **The host starts and answers in 27 ms** (median; best 17 ms, 95 % under 45 ms). One blink is about 100 ms.
- **The host at rest holds 2.5 MB of its own memory** (private working set; working set 10.0 MB, committed 36.6 MB). One photo from a phone is larger.
- **A small server in Blood starts and answers in 18 ms**, against 80 ms for Node.js and 30 ms for Bun.
- **The same small server holds 0.87 MB of its own memory**, against 25 MB for Node.js and 4.0 MB for Bun.
- **The same small window in Blood is finished in 254 ms**, against 317 ms for Electron, 419 ms for Tauri and 48 ms for Windows' own controls in C.
- **That window holds 63 MB of its own memory**, against 74 MB for Electron, 78 MB for Tauri and 1.7 MB for Windows' own controls.
- **Notes: the new program lists 500 notes in 2.3 ms** (first list after a start: 17.8 ms), against 6.9 ms and 26.7 ms for the old app on Bun.
- **A release build of the host from nothing takes 26.6 s** and peaks at 1.35 GB committed; with nothing changed, 2.0 s.

## A small server: Blood, Node.js and Bun

The same two answers — a few bytes of JSON and 100,000 bytes of text — from one process each, asked 2,500 times per run. Thirty runs each, in mixed order.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/server-start-dark.svg">
<img src="benchmarks/server-start-light.svg" alt="Start until the first answer, median: Blood 18.3 ms, Node.js 79.5 ms, Bun 30.4 ms.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/server-memory-dark.svg">
<img src="benchmarks/server-memory-light.svg" alt="Memory of its own, median: Blood 0.87 MB, Node.js 25.1 MB, Bun 4.0 MB.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/server-call-dark.svg">
<img src="benchmarks/server-call-light.svg" alt="One small call after another, median: Blood 0.051 ms, Node.js 0.052 ms, Bun 0.052 ms.">
</picture>

Blood starts fastest and holds the least memory. One call after another is as fast in all three (0.051–0.052 ms median). At rest Blood uses no measurable processor cycles and no context switches; Bun uses about 3.9 million cycles and 185 switches a second, Node.js 68 thousand cycles and 0.2 switches.

<details>
<summary>All numbers</summary>

| Program | What | Median | Best | 95 % | Worst | Runs |
|---|---|---|---|---|---|---|
| Blood | Start until ready | 10.6 ms | 7.4 ms | 16.3 ms | 18.9 ms | 30 |
| Blood | Start until first answer | 18.3 ms | 12.2 ms | 29.6 ms | 31.7 ms | 30 |
| Blood | Private working set | 0.87 MB | 0.75 MB | 0.88 MB | 0.88 MB | 30 |
| Blood | Working set | 5.35 MB | 5.24 MB | 5.37 MB | 5.37 MB | 30 |
| Blood | Committed | 2.77 MB | 2.76 MB | 2.78 MB | 2.79 MB | 30 |
| Blood | Threads | 4 | 4 | 4 | 4 | 30 |
| Blood | Processor cycles a second at rest | 0 | 0 | 0 | 0 | 30 |
| Blood | Context switches a second at rest | 0 | 0 | 0 | 0 | 30 |
| Blood | Small call, median | 0.051 ms | 0.021 ms | 0.055 ms | 0.058 ms | 30 |
| Blood | Small call, 95 % | 0.087 ms | 0.056 ms | 0.176 ms | 0.245 ms | 30 |
| Blood | 100 kB call, median | 0.082 ms | 0.058 ms | 0.137 ms | 0.141 ms | 30 |
| Blood | 100 kB call, 95 % | 0.152 ms | 0.109 ms | 0.219 ms | 0.234 ms | 30 |
| Node.js | Start until ready | 68.1 ms | 50.2 ms | 114 ms | 131 ms | 30 |
| Node.js | Start until first answer | 79.5 ms | 61.6 ms | 129 ms | 145 ms | 30 |
| Node.js | Private working set | 25.1 MB | 24.6 MB | 25.5 MB | 25.9 MB | 30 |
| Node.js | Working set | 56.4 MB | 55.9 MB | 56.8 MB | 57.2 MB | 30 |
| Node.js | Committed | 32.3 MB | 31.4 MB | 33.2 MB | 33.3 MB | 30 |
| Node.js | Threads | 9 | 9 | 9 | 9 | 30 |
| Node.js | Processor cycles a second at rest | 68,240 | 47,170 | 105,700 | 110,900 | 30 |
| Node.js | Context switches a second at rest | 0.2 | 0.2 | 1.0 | 1.2 | 30 |
| Node.js | Small call, median | 0.052 ms | 0.036 ms | 0.064 ms | 0.067 ms | 30 |
| Node.js | Small call, 95 % | 0.118 ms | 0.082 ms | 0.192 ms | 0.197 ms | 30 |
| Node.js | 100 kB call, median | 0.084 ms | 0.057 ms | 0.130 ms | 0.137 ms | 30 |
| Node.js | 100 kB call, 95 % | 0.193 ms | 0.104 ms | 0.411 ms | 0.463 ms | 30 |
| Bun | Start until ready | 22.2 ms | 15.1 ms | 36.1 ms | 38.4 ms | 30 |
| Bun | Start until first answer | 30.4 ms | 22.1 ms | 50.5 ms | 58.4 ms | 30 |
| Bun | Private working set | 4.02 MB | 3.99 MB | 4.09 MB | 4.10 MB | 30 |
| Bun | Working set | 15.8 MB | 15.7 MB | 15.9 MB | 15.9 MB | 30 |
| Bun | Committed | 52.7 MB | 52.4 MB | 55.3 MB | 55.4 MB | 30 |
| Bun | Threads | 11 | 11 | 12 | 12 | 30 |
| Bun | Processor cycles a second at rest | 3.95 M | 2.39 M | 6.03 M | 6.33 M | 30 |
| Bun | Context switches a second at rest | 185 | 89 | 259 | 262 | 30 |
| Bun | Small call, median | 0.052 ms | 0.021 ms | 0.055 ms | 0.055 ms | 30 |
| Bun | Small call, 95 % | 0.094 ms | 0.059 ms | 0.240 ms | 0.279 ms | 30 |
| Bun | 100 kB call, median | 0.086 ms | 0.056 ms | 0.104 ms | 0.109 ms | 30 |
| Bun | 100 kB call, 95 % | 0.176 ms | 0.114 ms | 0.367 ms | 0.615 ms | 30 |

</details>

### Many callers at once

A separate load tool (oha) asks each server from 1, 16 and 64 open connections for 5 seconds, after a 1-second warm-up, five rounds in mixed order. Calls a second, median of five rounds:

| Server | 1 connection, /hello | 16, /hello | 64, /hello | 1, /text | 16, /text | 64, /text |
|---|---|---|---|---|---|---|
| Blood | 25,507 | **51,955** | **50,735** | **15,291** | **19,783** | **16,231** |
| Bun | **25,310** | 43,882 | 45,680 | 9,919 | 13,706 | 13,126 |
| Node.js | 23,953 | 36,028 | 38,839 | 4,970 | 11,029 | 8,732 |

Blood answers the most calls a second from 16 and 64 connections and on the 100 kB answer at every connection count. With one connection and the small answer, all three are within 6 % of each other.

## The same small window: Blood, Windows' own controls, Tauri, Electron

One window, 900 × 600, dark: a text field, a button and a list of 5,000 rows of which only the visible ones are drawn. Four programs show the same thing. Windows' own controls in C are the lower bound; Electron and Tauri bring a browser, which the others do not. Thirty runs each.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/window-start-dark.svg">
<img src="benchmarks/window-start-light.svg" alt="Start until the window is finished, median: Blood 254 ms, Windows' own controls 48 ms, Tauri 419 ms, Electron 317 ms.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/window-memory-dark.svg">
<img src="benchmarks/window-memory-light.svg" alt="Memory of its own, median: Blood 63 MB, Windows' own controls 1.7 MB, Tauri 78 MB, Electron 74 MB.">
</picture>

Blood's window is finished sooner than Electron's and Tauri's, and holds less memory of its own. Windows' own controls in C are far ahead of all three: they are already in memory for other programs, and they bring no browser. Electron and Tauri bring text you can select, zoom, print, links and screen readers; the Blood window and the C window lack most of that.

<details>
<summary>All numbers</summary>

| Program | What | Median | Best | 95 % | Worst | Runs |
|---|---|---|---|---|---|---|
| Blood | Window visible | 254 ms | 218 ms | 401 ms | 439 ms | 30 |
| Blood | Window finished | 254 ms | 218 ms | 401 ms | 439 ms | 30 |
| Blood | Private working set | 63.0 MB | 62.6 MB | 63.1 MB | 63.1 MB | 30 |
| Blood | Working set | 98.8 MB | 98.4 MB | 98.9 MB | 98.9 MB | 30 |
| Blood | Committed | 131 MB | 130 MB | 132 MB | 132 MB | 30 |
| Blood | Processes | 1 | 1 | 1 | 1 | 30 |
| Blood | Threads | 18 | 18 | 18 | 18 | 30 |
| Blood | Processor cycles a second at rest | 7.59 M | 4.99 M | 11.4 M | 12.0 M | 30 |
| Blood | Context switches a second at rest | 166 | 157 | 180 | 182 | 30 |
| Blood | Bytes written a second at rest | 0 | 0 | 0 | 0 | 30 |
| Windows' own controls, in C | Window visible | 45.5 ms | 34.9 ms | 102 ms | 115 ms | 30 |
| Windows' own controls, in C | Window finished | 48.4 ms | 34.9 ms | 119 ms | 128 ms | 30 |
| Windows' own controls, in C | Private working set | 1.68 MB | 1.67 MB | 1.69 MB | 1.69 MB | 30 |
| Windows' own controls, in C | Working set | 12.0 MB | 11.9 MB | 12.1 MB | 12.1 MB | 30 |
| Windows' own controls, in C | Committed | 14.4 MB | 14.3 MB | 14.4 MB | 14.4 MB | 30 |
| Windows' own controls, in C | Processes | 1 | 1 | 1 | 1 | 30 |
| Windows' own controls, in C | Threads | 4 | 4 | 4 | 4 | 30 |
| Windows' own controls, in C | Processor cycles a second at rest | 0 | 0 | 0 | 0 | 30 |
| Windows' own controls, in C | Context switches a second at rest | 0 | 0 | 0 | 0 | 30 |
| Tauri | Window visible | 70.6 ms | 47.2 ms | 155 ms | 172 ms | 30 |
| Tauri | Window finished | 419 ms | 333 ms | 710 ms | 736 ms | 30 |
| Tauri | Private working set | 77.6 MB | 76.5 MB | 80.5 MB | 80.9 MB | 30 |
| Tauri | Working set | 346 MB | 345 MB | 352 MB | 356 MB | 30 |
| Tauri | Committed | 168 MB | 162 MB | 171 MB | 172 MB | 30 |
| Tauri | Processes | 7 | 7 | 7 | 7 | 30 |
| Tauri | Threads | 206 | 203 | 208 | 208 | 30 |
| Tauri | Processor cycles a second at rest | 15.6 M | 13.4 M | 22.0 M | 27.1 M | 30 |
| Tauri | Context switches a second at rest | 31.7 | 25.6 | 39.8 | 43.4 | 30 |
| Tauri | Bytes written a second at rest | 20,500 | 16,790 | 23,810 | 24,050 | 30 |
| Electron | Window visible | 166 ms | 138 ms | 277 ms | 311 ms | 30 |
| Electron | Window finished | 317 ms | 286 ms | 556 ms | 863 ms | 30 |
| Electron | Private working set | 74.4 MB | 73.3 MB | 77.8 MB | 77.9 MB | 30 |
| Electron | Working set | 305 MB | 301 MB | 316 MB | 320 MB | 30 |
| Electron | Committed | 153 MB | 150 MB | 156 MB | 156 MB | 30 |
| Electron | Processes | 4 | 4 | 4 | 4 | 30 |
| Electron | Threads | 134 | 131 | 137 | 139 | 30 |
| Electron | Processor cycles a second at rest | 10.2 M | 8.15 M | 14.8 M | 15.4 M | 30 |
| Electron | Context switches a second at rest | 92.8 | 87.0 | 105 | 109 | 30 |
| Electron | Bytes written a second at rest | 235 | 235 | 235 | 280 | 30 |

</details>

Electron and VSCodium were started with `--disable-features=CalculateNativeWinOcclusion`, because Chromium stops drawing when nobody can see its window, as at night when the screen sleeps. Their users do not have this switch. Tauri shows its page without it.

### One page or ten in Electron

Ten pages loaded at the start, ten loaded each when first opened, and one. Each page has the same list, field and button with its own data.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/pages-start-dark.svg">
<img src="benchmarks/pages-start-light.svg" alt="Start until the window is finished, median: Electron 1 page 317 ms, 10 pages on demand 323 ms, 10 pages at once 320 ms.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/pages-memory-dark.svg">
<img src="benchmarks/pages-memory-light.svg" alt="Memory of its own, median, only the first page open: Electron 1 page 74.4 MB, 10 pages on demand 75.1 MB, 10 pages at once 83.0 MB.">
</picture>

Ten pages at once cost 8.6 MB more than one (83.0 against 74.4 MB) and no measurable start time. Loading them on demand costs 0.7 MB and no start time. In Electron, the first page is what costs; the other nine cost almost nothing until they are opened.

## Programs people know

Notepad++, VSCodium and Joplin, each with its own settings folder and one small file open or none. They do far more than our small window; the numbers say what a full editor or notes program costs. Twenty runs each.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/known-start-dark.svg">
<img src="benchmarks/known-start-light.svg" alt="Start until the window is finished, median: Notepad++ 597 ms, VSCodium 4.09 s, Joplin 5.73 s.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/known-memory-dark.svg">
<img src="benchmarks/known-memory-light.svg" alt="Memory of its own, median: Notepad++ 18.8 MB, VSCodium 736 MB, Joplin 646 MB.">
</picture>

<details>
<summary>All numbers</summary>

| Program | What | Median | Best | 95 % | Worst | Runs |
|---|---|---|---|---|---|---|
| Notepad++ | Window visible | 498 ms | 421 ms | 1.44 s | 1.57 s | 20 |
| Notepad++ | Window finished | 597 ms | 421 ms | 1.44 s | 1.57 s | 20 |
| Notepad++ | Private working set | 18.8 MB | 18.6 MB | 19.0 MB | 19.1 MB | 20 |
| Notepad++ | Working set | 64.3 MB | 63.9 MB | 64.5 MB | 64.5 MB | 20 |
| Notepad++ | Committed | 65.1 MB | 63.5 MB | 65.7 MB | 66.0 MB | 20 |
| Notepad++ | Processes | 1 | 1 | 1 | 1 | 20 |
| Notepad++ | Threads | 23 | 23 | 23 | 23 | 20 |
| Notepad++ | Processor cycles a second at rest | 10.1 M | 6.42 M | 14.2 M | 14.4 M | 20 |
| Notepad++ | Context switches a second at rest | 91.0 | 82.8 | 121 | 127 | 20 |
| VSCodium | Window visible | 420 ms | 285 ms | 885 ms | 2.03 s | 20 |
| VSCodium | Window finished | 4.09 s | 3.62 s | 4.63 s | 5.88 s | 20 |
| VSCodium | Private working set | 736 MB | 712 MB | 769 MB | 777 MB | 20 |
| VSCodium | Working set | 1.38 GB | 1.34 GB | 1.42 GB | 1.51 GB | 20 |
| VSCodium | Committed | 1.09 GB | 1.05 GB | 1.12 GB | 1.12 GB | 20 |
| VSCodium | Processes | 8 | 8 | 8 | 8 | 20 |
| VSCodium | Threads | 261 | 258 | 264 | 265 | 20 |
| VSCodium | Processor cycles a second at rest | 93.3 M | 54.9 M | 145 M | 276 M | 20 |
| VSCodium | Context switches a second at rest | 443 | 318 | 560 | 1,263 | 20 |
| VSCodium | Bytes written a second at rest | 86,050 | 76,940 | 89,950 | 128,300 | 20 |
| Joplin | Window visible | 4.95 s | 3.80 s | 10.2 s | 16.2 s | 20 |
| Joplin | Window finished | 5.73 s | 4.35 s | 10.9 s | 17.1 s | 20 |
| Joplin | Private working set | 646 MB | 623 MB | 658 MB | 659 MB | 20 |
| Joplin | Working set | 1.08 GB | 1.05 GB | 1.09 GB | 1.09 GB | 20 |
| Joplin | Committed | 878 MB | 854 MB | 887 MB | 889 MB | 20 |
| Joplin | Processes | 6 | 6 | 6 | 6 | 20 |
| Joplin | Threads | 204 | 201 | 207 | 209 | 20 |
| Joplin | Processor cycles a second at rest | 39.8 M | 22.2 M | 55.2 M | 63.9 M | 20 |
| Joplin | Context switches a second at rest | 281 | 108 | 319 | 323 | 20 |
| Joplin | Bytes written a second at rest | 908 | 622 | 947 | 947 | 20 |

</details>

## Notes on disk: the new program beside the old app

The same 500 small notes and one large note, the same requests. The new program also packs lists, pins and changes, and waits until the disk has a save before it answers; the old app does neither. The first list after a start is shown apart from later ones. Thirty runs each.

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/notes-open-dark.svg">
<img src="benchmarks/notes-open-light.svg" alt="Open the large note, median: Blood 2.37 ms, the old app on Bun 2.55 ms.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/notes-list-dark.svg">
<img src="benchmarks/notes-list-light.svg" alt="First list of 500 notes after a start, median: Blood 17.8 ms, the old app on Bun 26.7 ms.">
</picture>

<picture>
<source media="(prefers-color-scheme: dark)" srcset="benchmarks/notes-save-dark.svg">
<img src="benchmarks/notes-save-light.svg" alt="Save a small note, median: Blood 3.78 ms, the old app on Bun 1.59 ms.">
</picture>

The new program starts sooner, holds less memory, lists notes faster (first list 17.8 against 26.7 ms; later lists 2.3 against 6.9 ms) and opens a small note faster (0.20 against 0.38 ms). It saves slower (small note 3.78 against 1.59 ms; large note 7.64 against 5.34 ms), because it waits until the disk has the save before it answers and the old app does not. Opening the large note is about equal (2.37 against 2.55 ms). Pins are slower (0.104 against 0.048 ms).

<details>
<summary>All numbers</summary>

| Program | What | Median | Best | 95 % | Worst | Runs |
|---|---|---|---|---|---|---|
| Blood | Start until ready | 16.8 ms | 13.2 ms | 31.2 ms | 31.5 ms | 30 |
| Blood | Start until first answer | 24.9 ms | 18.3 ms | 38.2 ms | 39.4 ms | 30 |
| Blood | Private working set | 13.3 MB | 10.7 MB | 15.0 MB | 15.2 MB | 30 |
| Blood | Working set | 20.1 MB | 17.6 MB | 21.9 MB | 22.0 MB | 30 |
| Blood | Committed | 82.7 MB | 79.8 MB | 84.7 MB | 84.7 MB | 30 |
| Blood | Threads | 32 | 31 | 32 | 32 | 30 |
| Blood | Processor cycles a second at rest | 680,700 | 254,500 | 1.39 M | 2.53 M | 30 |
| Blood | Context switches a second at rest | 0 | 0 | 5.0 | 5.2 | 30 |
| Blood | Pins, median | 0.104 ms | 0.059 ms | 0.192 ms | 0.199 ms | 30 |
| Blood | First list of 500, median | 17.8 ms | 15.0 ms | 28.3 ms | 29.7 ms | 30 |
| Blood | Later list of 500, median | 2.30 ms | 1.85 ms | 4.76 ms | 7.20 ms | 30 |
| Blood | Open a small note, median | 0.204 ms | 0.155 ms | 0.503 ms | 0.532 ms | 30 |
| Blood | Open the large note, median | 2.37 ms | 1.79 ms | 4.29 ms | 4.92 ms | 30 |
| Blood | Save a small note, median | 3.78 ms | 3.37 ms | 5.53 ms | 5.99 ms | 30 |
| Blood | Save the large note, median | 7.64 ms | 6.13 ms | 12.8 ms | 13.2 ms | 30 |
| The old app, on Bun | Start until ready | 23.3 ms | 19.3 ms | 45.0 ms | 83.9 ms | 30 |
| The old app, on Bun | Start until first answer | 29.9 ms | 25.3 ms | 59.4 ms | 95.6 ms | 30 |
| The old app, on Bun | Private working set | 18.5 MB | 16.1 MB | 23.6 MB | 24.6 MB | 30 |
| The old app, on Bun | Working set | 58.3 MB | 43.8 MB | 63.4 MB | 66.2 MB | 30 |
| The old app, on Bun | Committed | 170 MB | 163 MB | 175 MB | 177 MB | 30 |
| The old app, on Bun | Threads | 20 | 20 | 21 | 21 | 30 |
| The old app, on Bun | Processor cycles a second at rest | 7.73 M | 4.11 M | 10.9 M | 11.1 M | 30 |
| The old app, on Bun | Context switches a second at rest | 167 | 111 | 221 | 230 | 30 |
| The old app, on Bun | Pins, median | 0.048 ms | 0.040 ms | 0.114 ms | 0.116 ms | 30 |
| The old app, on Bun | First list of 500, median | 26.7 ms | 20.6 ms | 50.8 ms | 56.9 ms | 30 |
| The old app, on Bun | Later list of 500, median | 6.89 ms | 5.84 ms | 12.2 ms | 13.0 ms | 30 |
| The old app, on Bun | Open a small note, median | 0.375 ms | 0.242 ms | 0.794 ms | 0.799 ms | 30 |
| The old app, on Bun | Open the large note, median | 2.55 ms | 1.87 ms | 5.05 ms | 6.14 ms | 30 |
| The old app, on Bun | Save a small note, median | 1.59 ms | 1.06 ms | 3.25 ms | 4.26 ms | 30 |
| The old app, on Bun | Save the large note, median | 5.34 ms | 3.07 ms | 7.49 ms | 8.55 ms | 30 |

</details>

## The host without a window

The program that runs all the time, answers the window, phones, the command line and agents. Two calls are timed: one to the egg mini app and one to settings, 1,000 each per run. Thirty runs.

| What | Median | Best | 95 % | Worst | Runs |
|---|---|---|---|---|---|
| Start until ready | 19.8 ms | 12.4 ms | 36.7 ms | 63.7 ms | 30 |
| Start until first answer | 27.4 ms | 17.1 ms | 44.9 ms | 67.6 ms | 30 |
| Private working set | 2.52 MB | 2.44 MB | 2.61 MB | 2.62 MB | 30 |
| Working set | 9.96 MB | 9.89 MB | 10.1 MB | 10.1 MB | 30 |
| Committed | 36.6 MB | 34.5 MB | 37.8 MB | 41.1 MB | 30 |
| Processes | 1 | 1 | 1 | 1 | 30 |
| Threads | 21 | 20 | 22 | 23 | 30 |
| Processor cycles a second at rest | 212,700 | 127,900 | 269,500 | 289,800 | 30 |
| Context switches a second at rest | 0.95 | 0.90 | 1.1 | 1.4 | 30 |
| egg.now call, median | 0.128 ms | 0.065 ms | 0.193 ms | 0.195 ms | 30 |
| egg.now call, 95 % | 0.213 ms | 0.138 ms | 0.281 ms | 0.434 ms | 30 |
| app.settings call, median | 0.188 ms | 0.086 ms | 0.261 ms | 0.274 ms | 30 |
| app.settings call, 95 % | 0.305 ms | 0.154 ms | 0.431 ms | 0.583 ms | 30 |

### Left alone for three minutes

Five runs, each left alone for one minute and then watched for three more, with no client. Median: private working set 2.41 MB, working set 9.86 MB, committed 36.5 MB, 18 threads, 198,900 processor cycles a second, 1.08 context switches a second, 0 bytes written a second. The PC was 49–85 % busy with other sessions' agents during these runs; the host's own counters are what is shown.

## What happens when things go badly

Each test starts and ends its own programs. Nothing here touches the real PC settings or anybody's files.

| Test | Result |
|---|---|
| 1,000 calls at the same moment | 1,000 of 1,000 answered in 358 ms; still answering afterwards: yes |
| Two hosts started together, 200 times | one stayed and answered: 200 of 200 |
| Killed while saving, 200 times (new notes program) | torn notes: 0; older than the last confirmed save: 4; confirmed saves: 770 |
| Killed while saving, 200 times (old notes app) | torn notes: 0; older than the last confirmed save: 4; confirmed saves: 814 |

No note was torn in 400 kills. In 4 of 200 kills the new program's note on disk was older than a save it had already confirmed; the cause is not known yet and is being looked into. The old app shows the same count, which fits its writing in place without a flush.

## Blood itself: building the host

The compiler on our own program, five runs each. "Clean" means no database and no objects; the fetched packages stay, so no download is timed. One line changed is one real line added to a file before the build.

| Case | Time, median | Processor time | Highest committed | Runs |
|---|---|---|---|---|
| Check, nothing built before | 7.40 s | 22.1 s | 1.05 GB | 5 |
| Test, nothing built before | 19.3 s | 50.7 s | 1.28 GB | 5 |
| Release build, nothing built before | 26.6 s | 96.2 s | 1.35 GB | 5 |
| Release build, nothing changed | 1.98 s | 3.22 s | 418 MB | 5 |
| Release build, one line changed in a leaf | 2.71 s | 4.22 s | 424 MB | 5 |
| Release build, one line changed in a core package | 2.60 s | 4.28 s | 426 MB | 5 |
| Test, nothing changed | 3.90 s | 5.17 s | 868 MB | 5 |
| Test, one line changed in a core package | 4.26 s | 6.28 s | 1.09 GB | 5 |

A clean release build uses about 3.6 processor cores on average (96.2 s of processor time in 26.6 s). Changing one line in a leaf or in a core package adds about 0.6–0.7 s to an unchanged build. The tests of `programs/ultimate` at `ce4a73a` are only 5, so the test numbers say how long that program takes, not a large one.

## Each mini app alone

Planned as one of the main charts: every mini app opened directly in the full program against a build that holds only that one, beside the same Electron program with one page and with ten. The Electron side is measured above: ten pages at once cost 8.6 MB more than one, and loading them on demand costs 0.7 MB. The single-app builds are generated from `all_apps()` in `programs/ultimate/apps.blood` and exist only to measure; they are never shipped. They wait until more mini apps are on `main`.

## Where it is slower

- **The window against Windows' own controls.** Blood's window is finished in 254 ms and holds 63 MB; the same window in C with Windows' own controls takes 48 ms and holds 1.7 MB. The C window is already in memory for other programs and brings no browser.
- **Saving a note.** The new program saves a small note in 3.78 ms and a large one in 7.64 ms; the old app takes 1.59 ms and 5.34 ms. The new program waits until the disk has the save before it answers; the old app does not.
- **Pins.** 0.104 ms against 0.048 ms for the old app.
- **One small call with one connection.** All three servers are within 6 %; Bun is 0.8 % ahead of Blood on the small answer with one connection.
- **Start of the window against Tauri's first visible frame.** Tauri shows its window in 71 ms, Blood in 254 ms; Tauri's window is finished later (419 ms) because its page keeps changing for longer.

## How it was measured

One life of a program: clear its own files, start it suspended inside a Windows job of its own so everything it starts is counted and ended with it, let it go, wait for its own sign (a file, a printed line, or a window whose picture stops changing), leave it alone, read memory, watch it doing nothing, end it. In every round each program has one turn, in an order shuffled from a written-down seed. Warm-up rounds are kept in the raw data and in no number.

Shown: median, best, 95th percentile (a run that happened, not a value between two), worst, count. Memory is the sum of private working sets over all processes of the program; working set and committed are shown beside it. Processor time at rest is counted in cycles because Windows' processor times move in steps of 15.6 ms. Every sample records whether all processes ran at normal priority and how busy the whole PC was. All runs were at normal priority.

What is not measured yet: cold start (emptying the file cache needs administrator rights), the finished window and its pages, each mini app alone, Lumen, the old autoresetlol, and anything that needs the phone. The PC was shared with other sessions' agents during this pass; a second night on a quiet PC must agree within 10 % before these numbers are called final.

Repeat: `bench run <plan.json> <folder>`, then `bench show <folder>` and `bench draw <runs> <pictures>`. The plans and the programs compared live in `tools/bench`. The one-page version of this document is `docs/benchmarks.html`.
