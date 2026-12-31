# `ui`, taken over from Blood

From [anomalyco/blood](https://github.com/anomalyco/blood) 0.0.23, commit `f3fc22cb0beab5bef698feaf274a7d472deb61af`, folder `pkg/ui`. MIT License, see `LICENSE`.

We keep a copy because the window needs a few lines of the Windows host to be different, and a package from `.Blood` cannot be patched. Everything not listed here is as it was.

## Left out

- The hosts for macOS, Linux, Android and iOS: `mac`, `linux`, `android`, `ios`. Of the one for the browser, `web`, only `surface.blood` and the scripts are here. Three files stay because the Windows host includes them: `linux/ui_linux.h`, `linux/wayland_stubs.c`, `mac/ui_types.h`.
- `terminal`, `desktop`, `inbox`, `examples`: nothing here uses them.
- Tests, smoke programs, build scripts and `AGENTS.md`.

## Changed

One commit each, so that a later version of Blood can be copied over and the changes put on top again. A change that Blood has itself by then is dropped.

1. **`package.blood` of every package**: no `batches`, no tests, no `Link` for other systems; `abi` comes from `.Blood`.
2. **`win/shell_win.c`: right and middle button.** The Windows host only told of the left one, although `EV_DOWN` and `EV_UP` have room for the button and the Blood side reads it. Menus need the right button.
3. **`win/shell_win.c`: waits as long as it was asked to.** The host woke up every 2 seconds whatever `set_idle_wait_ms` said. A window that nobody touches should cost nothing, and all that changes it wakes the host anyway.
4. **`win/text_win.c`: letters may stand above and below their line.** Every run was clipped to its own box, which is as high as the line, so the marks of "Ấ" and "Ễ" were cut whenever the line was tight. A run now has half its font size more room on both sides, before the clip from outside is applied, which cuts as before. Text fields had the same fault in `gpu/encode.blood`: their text is now clipped to the whole height of the field.
5. **Wrapped text takes the line height asked for, and is broken once.** The Windows host broke paragraphs itself, with the font's own line height, always from the left, and at most 64 lines; measuring did it with other code. Now `window/shell.blood` cuts wrapped runs into lines before every frame with the code that measured them (`host/text.blood`, as the iOS host does), and `emit_wrapped` in C is gone. With it:
   - `line_inset` puts half of the extra space above a line, as the host does with a single line, so that the baseline a row lines up by is the one drawn.
   - `text_run_is_wrapped` knows the line height. Two lines of 28/30 were taken for one, because their box is lower than 2.2 times the font size.
6. **The scale of the interface goes to 200 %, and `Window.set_ui_scale` returns the scale really set** (0 when refused) in place of `true`. It stopped at 160 % and still said yes.
7. **`View.skip_tab()`: one Tab stop for a group.** Tab went to every control, so a row of tabs or a list needed as many presses as it has entries. A marked control keeps click, keys, `Cmds.focus` and its place for screen readers; Tab passes it, and goes on from it when it has the focus. The routes keep it in the order with a flag (`TabStop`), because `Cmds.focus` looks there too.
8. **The ring of the focus is 2 wide, and `Style.focus_ink` is its colour.** It was 1.5 wide and always the text colour of Blood's own palette at 80 %, which cannot be seen on every ground. The gap of 2 stays. Without `focus_ink` the old colour is taken.
9. **`View.is_pressed(id)` and `View.is_focused(id)`**, made like `is_hovered`: `draw` can answer to a press with a movement and show for the keyboard what it shows for the pointer. The answers are in `routing/held.blood`; every place that asked whether the hover had changed since `draw` now asks for these two as well. A page that asks for neither pays nothing: whether the focus shows takes a search through its controls.
10. **`View.rect_of(id)`**: where a control stands in the frame on the screen, so that a tip or a menu can stay inside the window. Only `Scene` knew it, and `draw` cannot reach that. Every `draw` now starts with a copy of the ids and boxes of the last frame, 24 bytes for each node.
11. **`win/shaders.hlsl`: shadows without seams.** The corner of a shadow was a guess that jumped where the straight edge begins, by up to a tenth of the shadow with a blur much larger than the corner: two lines below every dialog. Now the shadow is the exact one of a square box less what the corners leave out. `win/shaders_dxil.inc` is made from the shaders by `win/build-dxil.sh`, which is Blood's and unchanged. With the untouched shaders and `dxc` 1.10.2611 from Microsoft it gives Blood's file byte for byte.
12. **`View.is_used(id)`**, beside `is_pressed` in `routing/held.blood`: the pointer has pressed this control and not left it since. The tip with a button's name goes away with the press, as in other programs, and does not lie over what the press opened.
13. **`win/d3d12_win.c`: the first pictures do not wait for the graphics card.** Loading the card's driver took 150 ms of the 210 until a window stood. Now WARP, which needs 15, draws until the card is ready (`load_card`, another thread), and the next picture moves to it as after a lost device. An image is uploaded only once the card is there, because it lives on one device.

The next ones came with Slice Player, whose interface was drawn over the same `ui` with them. Nothing changes for a page that does not ask for them.

14. **`Ctx.path` with a `Pen`**: an outline of lines and curves painted as one shape, stroked and filled, and turned as a whole. Icons in translucent ink showed every joint.
15. **`Style.frost` and `frost_blur`**: a blur of what lies under a box, as CSS `backdrop-filter`, on Windows and in the browser.
16. **`Window.set_browser_look`**: translucent ink is mixed on sRGB values as in CSS, and emoji have their colours.
17. **`View.on_right_click`**, also for the menu key and Shift+F10, **`View.on_file_drop`** with `Window.accept_files`, and **`View.cursor`** with the hands and the barred circle.
18. **The wheel goes on to what lies below a node that ignores it, and the hover is found again** when something that covered the pointer's place is gone.
19. **`web`, the other end of `ui` in a browser**: `surface.blood` and `js`. It hands over paths, frost and the cursor, shows a tall field as a text area, and its window has `wasm`, for the exports that a program adds. `apps/music/web` paints with it.
20. **`win/d3d12_win.c`: an image is uploaded and released without waiting for the graphics card.** Each upload waited twice until the card had nothing left to do, on the thread that draws. With forty covers and a card that another program loads, the window stood still for seconds. Now every upload has a command list of its own, a released texture lives until the card is through with it, and its slot is given away only then. Replacing an image in its slot still waits, because the slot is in use.

For the sounds of the interface:

21. **`Scene.take_picked()`**: what `View.describe` and `View.describe_switch` said of the control whose message went out last. Every click, Enter and press of a screen reader comes through `take_pick_msg`, so one place can answer to all controls by their kind.
