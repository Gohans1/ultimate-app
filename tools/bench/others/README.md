# The programs that Blood is compared with

Small on purpose, so that anybody can read them and say where the comparison is unfair.

**The small window**: 900 x 600, dark, a text field, a button that puts the text on top of the list, and a list of 5,000 rows, of which only the visible ones are drawn. Four versions: `window-blood` (Blood's `ui`), `window-win32` (C and nothing but Windows' own controls), `window-electron` and `window-tauri` (both show `window-page`).

What is unfair, and to whom:
- Electron and Tauri bring a browser: text you can select, zoom, print, links, screen readers. The others lack most of it.
- Windows' own controls are already in memory for other programs, so the C version pays little for them.
- Tauri uses the browser that comes with Windows. Its memory is counted, its size on disk is not.
- A browser stops drawing when nobody can see its window, as at night when the screen sleeps. Electron, Tauri and VSCodium are therefore started with `--disable-features=CalculateNativeWinOcclusion`, which their users do not have.
- The Blood version draws on the graphics card. The driver's memory is in its numbers.

**One page or ten**: `window-page` takes `?pages=10`, which loads all ten at the start, and `?pages=10&lazy`, which loads each when it is first opened. Each page has code and 5,000 rows of its own.

**The small server**: `GET /hello` answers a few bytes of JSON with a counter, `GET /text` 100,000 bytes. It listens on this computer only and prints its port. `server-blood`, `server-node.mjs`, `server-bun.js`, each with what the language brings along and one process. The load comes from [oha](https://github.com/hatoo/oha), which belongs to none of them.

**The notes**: `make-notes.mjs` writes the same 500 small notes and one large one for the old notes app and for the new files part, always from the same seed.
