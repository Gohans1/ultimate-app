# Benchmarks

What this app weighs and how fast it is, measured, with what is slow in the same tables as what is fast.

**Status: first notes, 26 December 2026. Not a benchmark yet.** The numbers below were taken by hand while the parts were built, mostly in one run each, often before a review changed the code. They show the size of things. The full measurement comes with the finished app: one command, at least 30 runs, median and 95th percentile, two nights. Fields without a number are listed so that none is forgotten.

Machine: Intel Core i5-14600KF, 32 GB, NVIDIA GeForce RTX 3060, Windows 11 build 26300. Blood 0.0.23, release builds.

Memory comes in up to three numbers. *Private working set*: what only this process holds in RAM. *Working set*: the same plus Windows files that other programs share. *Committed*: what Windows has promised to the process, used or not.

## The program without a window

It runs all the time, answers the window, phones, the command line and AI agents, and holds all mini apps.

| What | Measured |
|---|---|
| Program file, no window and no mini apps in it yet | 3.2 MB |
| First command, with the start of the program | 79 ms |
| Private working set at rest, 60 s without clients | 2.0 MB |
| Working set at rest | 9.5 MB |
| Committed at rest | 32.1 MB |
| Processor time in those 60 s | 0 ms |
| Threads | 21 |
| Context switches at rest | about 2.5 a second; the cause is not proven yet |
| One call from an AI agent (MCP) | 0.1 to 6 ms, two of eight at 18 and 48 ms; the 48 ms started the program |
| List of tools an agent has to read | 3 tools, 1,852 bytes |
| Quit while a piece of work refuses to end | 8.3 s, the limit is 8; saved settings were whole |

## The window

From a trial with one note view, not from the finished window.

| What | Measured |
|---|---|
| Start of the process until the first frame, quiet PC | 216 to 242 ms |
| The same while other builds ran | mostly 270 to 403 ms |
| The same for a file Windows has never run, so after each update | 500 to 965 ms |
| Working set while open | 98 to 103 MB; the goal of 60 was missed |
| Private memory while open | 135 to 140 MB, and 30 MB on the graphics card |
| After closing | nothing, the process is gone |
| Scrolling | 16.7 ms between frames, worst 17.7 on a quiet PC and 34.5 on a busy one |

Most of that memory is there with an empty note too (97 MB): Direct3D, the driver and `pkg/ui`. It was not split further.

## Server

| What | Measured |
|---|---|
| 40 bytes there and back over a WebSocket, 10,000 times | median 38 µs, 99 % below 151 µs, worst 2.8 ms |
| 5 MB there and back | 108 ms |
| A short message while 5 MB are under way, 38 times | median 2.2 ms, worst 7.2 ms |
| Open and close a connection | median 2.2 ms, worst 27 ms |
| Reads beside 1,439 saves without a pause | 27,253, none wrong |

## Notes on disk, beside the old app

The old app is a server in TypeScript by the same owner that runs on Bun. Same requests, same notes, same PC; median / 99 %. Taken before the review; the list with state has been rewritten since and is not measured again yet.

| What | Old app (Bun) | Blood |
|---|---|---|
| First answer after the start | 615 ms | 56 ms |
| Working set | 53 MB | 9.6 MB |
| Committed | 191 MB | 28 MB |
| Open a small note | 0.97 / 4.8 ms | 0.54 / 2.2 ms |
| Open 5 MB, packed | 60 / 130 ms | 36 / 48 ms |
| Open 5 MB, not packed | 17 / 40 ms | 17 / 44 ms |
| List of 500 notes, no state | 7.2 / 17 ms | 9.0 / 25 ms |
| List of 500 notes with state | **14 / 46 ms** | 40 / 4,136 ms, slower |
| Save 5 MB | **23 / 53 ms** | 38 / 94 ms, slower |

## Lumen, a studio light simulator in 3D

A port of a WebGL page. Page beside page in the same browser, one run; the original is JavaScript with three.js.

| What | Original | Blood |
|---|---|---|
| Start until the first picture, files local | 3.18 s | 1.86 s |
| A light moves, median / near worst | 15.8 / 96.5 ms | 9.0 / 17.8 ms |
| The bust turns, median / near worst | **7.6** / 45.8 ms | 10.0 / **33.2** ms |
| Power changes | **5.3 / 12.3 ms** | 7.1 / 36.2 ms |
| Program's own share of a frame | **0.5 to 0.7 ms** | 1.5 ms |
| Program memory | 158 MB | 0.8 MB and 2.9 MB of wasm |
| Code, gzip | 260 KB | 152 KB |

In a window of its own instead of a browser: first picture after 0.7 to 1.0 s; 750 MB committed, 260 MB in RAM and 405 MB on the graphics card while it is open.

## Blood itself

| What | Measured |
|---|---|
| Blood in the repository | 18,085 lines, 6,221 of them tests |
| All 336 tests of 20 packages, one compiler job, lowest priority, PC in use | 6 min 8 s, partly from the cache |
| Highest memory of the compiler in that run | 737 MB |
| Build of the 3.2 MB program | 14 s |

## Still to measure

- **Size**: by part (runtime, `ui`, mini apps, texts, icons, fonts); wasm raw, gzip and brotli; weight of the page until its first screen.
- **Start**: with 5,000 notes; cold; after an update; page on the PC and on a phone, first and later visits; cost for the start of Windows.
- **Memory**: each page of the window; after an hour; after a day at rest; graphics memory; the browser tab.
- **At rest**: 10 minutes of processor time, disk writes, network, power.
- **Feel**: key press until the letter is on the screen (short note, 200,000 characters, 1 MB); change of page; frames while scrolling long notes, 5,000 rows and the process list; search over 5,000 notes.
- **Work**: list of 5,000 and 50,000 notes; Markdown in MB/s; 1,000 undos; a full reading of all processes beside Windows' Task Manager; how exactly a shutdown timer fires; a notification until the phone shows it.
- **Stress**: 1,000 calls at once; clients that never read; a full disk; killed 200 times while saving, notes lost.
- **Blood**: `check`, `test` and release builds, clean, unchanged and after one changed line, in time and memory, for Windows and wasm; crashes and workarounds met on the way; faults found by the type and effect system before a test found them.

## How it will be measured

At night with nothing else running; median, best, 95th percentile and number of runs; the state of the PC with every run; comparisons only with programs run here in the same way. What is slower stays in the table.
