# Games

A game is a mini app of the group Games. It plays in the browser that shows it, never on the computer that runs the program: nothing is drawn there and sent as pictures. The same folder goes into two builds:

- **the app** (`blood run build.main`): the paired page and the window of the owner. Every game is in it.
- **the public page** (`blood run build.main -- public`): plain files for any web server, without login and without a way back to the owner's computer. Only games with `is_public: true` are in it.

## The folder

```
apps/<name>/
  web/
    package.blood   the program for the browser, built with --target wasm32-unknown-unknown --emit cdylib
    *.blood         its exports
    game.js         the browser: GPU, input, sound, files, what is kept
    assets/         files beside it, all in one folder. Optional.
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

All rules, the scene, the camera and what is to be drawn live in Blood packages with `caps: []`. They know no browser: they are told the time that has passed, the size, and what is pressed, and answer what to draw. Shaders are WGSL. Then only `web/` has to be written a second time for the window.

**The window.** Blood's own `ui` draws with Direct3D 12 on Windows and has no place for another program's shaders in it. [bgpu](https://github.com/Joseluk/bgpu) (MIT, Blood 0.0.23) is wgpu written in Blood: WGSL and one API for Direct3D 12 and for WebGPU in the browser, with compute. It says that its API still changes. So the way for the window is: the game as a process of its own, whose window lies in ours, drawing with bgpu; when its page closes the process ends, and all memory with it. This is not built yet and not tried here; it comes with the first game.

## Before it is public

`blood run build.main -- public` fails when a file of the public page holds a private word: the name of an action, the words of a private app, or how a device reaches this computer. The same search runs in `blood test tools/build` with the sample game. It cannot judge pictures, models, sounds and fonts: write where each came from and its licence in `apps/<name>/README.md`, and use only what may be used for money without naming the author, or name them in the game.
