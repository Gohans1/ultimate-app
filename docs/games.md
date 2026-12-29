# Games

A game is a mini app of the group Games. It plays on the device that shows it: in the browser of a phone or another computer, and natively in the window. Nothing is drawn on one computer and sent to another as pictures. The same folder goes into two builds:

- **the app** (`blood run build.main`): the paired page and the window of the owner. Every game is in it.
- **the public page** (`blood run build.main -- public`): plain files for any web server, without login and without a way back to the owner's computer. Only games with `is_public: true` are in it.

## The folder

```
apps/<name>/
  web/
    package.blood   the program for the browser, built with --target wasm32-unknown-unknown --emit cdylib
    *.blood         its exports
    game.js         the browser: GPU, input, sound, files, what is kept
    assets/         files beside it. Optional.
  <other folders>   the rest of the game, as packages of their own that `web/` depends on
```

and one line in `apps/catalogue/apps.blood`, with `group: .Games`. Then `blood run catalogue.main`. A game has no `api`, `engine` or `face`.

The build puts `game.js`, `game.wasm` and `assets/` beside each other, so `game.js` finds them with `new URL('game.wasm', import.meta.url)`. A smallest game is `tools/build/sample/orbs/web`.

## What `game.js` gives

```js
export async function mount(root) { …; return { close() { … } } }
```

- `root` is an empty `div` as large as the place it has. Everything the game shows goes inside it: a canvas, its buttons. Styles of its own names only, for the page around it has its own.
- `close()` gives everything back: the frame loop, listeners, sound, `device.destroy()`, and what it put into `root`. The game may be opened again in the same page, so the module keeps nothing outside `mount`.
- It is loaded when the page is opened, and not before.
- `document.documentElement.lang` is `en` or `vi`.
- It keeps its progress in `localStorage`, under names that begin with its own: `orbs.score`. Progress stays on that device.
- It loads nothing from other addresses. The page allows `'self'` only, no inline scripts, and WebAssembly.
- Ctrl K, Alt 1 to 9 and the way back belong to the page.

## The core

All rules, the scene, the camera and what is to be drawn live in Blood packages with `caps: []`. They know no browser: they are told the time that has passed, the size, and what is pressed, and answer what to draw. Shaders are WGSL. So `web/` and `native/` stay thin.

## The window

In a browser and on a phone the game draws with WebGPU. In the window of the program it draws natively, not in a web view, with [bgpu](https://github.com/Joseluk/bgpu) (MIT, written in Blood): one API and WGSL for Direct3D 12, Vulkan and the WebGPU of a browser. Its author says that the API still changes and that in a browser it needs WebAssembly JSPI. The program itself does not use bgpu: only the game's own folder depends on it, and a copy lies in `vendor/bgpu`.

```
apps/<name>/
  web/       as above
  native/    package.blood and main: the same core, drawn with bgpu in a window of its own. Optional.
    files.py what turns the files of `web/assets` into those the window reads. Optional.
```

- The build makes it `games/<name>/<name>.exe` beside `ultimate.exe`, with its files beside it. `files.py` is called with the folder it reads and the folder it writes.
- It is started when its page is opened in the window and ended when the page is left (`programs/ultimate/game.blood`), so nothing of it, neither code nor memory of the GPU, is there before or after. A game that crashes does not take the program with it. The page shows whether it runs, brings it to the front, and starts it again after it was closed (`ui/shell/game.blood`).
- It is started with `--tied --language en|vi`. With `--tied` it ends by itself when its standard input closes, and has five seconds to save. Without it, it is a program that anybody can start.
- The title of its window is the English title in the catalogue: that is how the program finds it.
- Progress lies in the program's data folder, under the game's name. It is not shared with the browser.

It does not lie inside the window of the program: `ui` has no place for foreign drawing, and a child window of another process makes both wait for each other's input.

## Before it is public

`blood run build.main -- public` fails when a file of the public page holds a private word: the name of an action, the words of a private app, or how a device reaches this computer. The same search runs in `blood test tools/build` with the sample game. It cannot judge pictures, models, sounds and fonts: write where each came from and its licence in `apps/<name>/README.md`, and use only what may be used for money without naming the author, or name them in the game.
