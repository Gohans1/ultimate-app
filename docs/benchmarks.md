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

The old app is a server in TypeScript by the same owner that runs on Bun. Same requests, same notes, same PC; median / 99 %. One run at the lowest priority on 26 December, after the reviews.

| What | Old app (Bun) | Blood |
|---|---|---|
| First answer after the start | 485 ms | 154 ms |
| Working set | 65 MB | 17 MB |
| Private memory | 204 MB | 74 MB |
| List of pins | **0.08 / 0.32 ms** | 0.13 / 0.63 ms, slower |
| Open a small note | 0.54 / 1.7 ms | 0.35 / 0.93 ms |
| Open 5 MB, packed | 55 / 87 ms | 33 / 64 ms |
| Open 5 MB, not packed | **11 / 27 ms** | 14 / 38 ms, slower |
| List of 500 notes, no state | 5.3 / 9.2 ms | 1.2 / 17 ms |
| List of 500 notes with state | 10 / 41 ms | 4.3 / 734 ms, the first one much slower |
| Save 3 KB, median of four runs each | **1.3 to 5.2 ms** | 4.0 to 14 ms, slower |
| Save 5 MB | **16 / 34 ms** | 48 / 62 ms, slower |

**Saving is slower than in the old app.** A note of 5 MB takes about three times as long, 48 ms instead of 16; in a second measurement 43 to 59 instead of 21 to 30. An ordinary note of a few KB is slower too, but both stay below 15 ms in the median, which nobody feels. Two reasons were found:

- Each save waits until the disk itself has the new text, so that a power cut can't leave an empty note. The old app does not wait. This takes about 2.3 ms for a small note and 7 to 15 ms for 5 MB. It stays.
- The old text is opened and compared right before it is replaced, so that nothing another program wrote is lost. The old app does the same, but Windows lets this program wait 8 to 32 ms when it first opens a 5 MB note that was just replaced, and Bun 0.2 to 11.5 ms for the same steps. Why is not proven; a virus scanner that trusts a known program more would explain it. Leaving out the wait for the disk, other sharing and the older way of renaming changed nothing about it.

**The 734 ms** are the very first list after the program itself has written the state of all 500 notes, which a test does and a person does not. After one written state the first list takes 4 to 13 ms, after a restart about 20 (old app: 30), and every later one 2 to 4.

These numbers differ by a factor of two and more from run to run, for both programs.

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
