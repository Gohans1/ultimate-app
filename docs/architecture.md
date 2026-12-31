# How the program is built

One program, `ultimate.exe`, plays several roles. The **host** stays resident, owns all data and runs every feature. The **window**, the **phone** page, the **command line** and the **MCP** role are clients: they hold no data of their own and start the host when it is not there. Anything that can be done is an **action**, so whatever a button does, an agent can do too.

## Packages

| Package | What |
|---|---|
| `core/action` | actions, their schemas and errors, streams, news, status and alarm |
| `core/store` | settings and small data of the mini apps |
| `core/wire` | the messages between the program and its clients |
| `core/hands` | tasks that come with the work and go when there is none |
| `core/egg/api`, `core/egg/engine` | an egg timer: the example below, and what the tests of the program run on |

A mini app has up to three packages, and a line in `apps/catalogue/apps.blood` with its name, icon, group and words. That one list makes the sidebar, the search, the page Apps, the engines and the pages: `blood run catalogue.main` writes it into the programs. By default a mini app is in the window, on the web page and on the phone; `is_public` only says that it may also be on the public page (`docs/games.md`).

| Package | Namespace | Holds | Uses |
|---|---|---|---|
| `apps/power/api` | `power` | the service that lists its actions, with their inputs and outputs | nothing of the mini app |
| `apps/power/engine` | `power.engine` | the work behind them: a layer that implements the service | `api` |
| `apps/power/face` | `power.face` | its pages, as data | `api` |

Nobody uses `engine` except the program.

`api` stands alone because the client is also compiled for the phone's browser: it needs the types of the actions, and must not pull in files, Windows or network.

## Actions

```blood
/// An egg timer.
@derive(action.Api)
pub shareable service egg.Actions {
    /// Whether an egg cooks, and until when.
    @action.read
    fn now() -> Egg
    /// The same, again and again as it changes.
    @action.read
    fn watch(out: action.Stream<Egg>)
    /// Starts to cook. An egg that cooks already is thrown away.
    fn boil(input: Boil) -> Egg
    /// Takes the egg out early.
    fn cancel() -> Egg fails { action.Error }
    /// Throws every egg in the house away.
    @action.dangerous
    @action.asks(en: "Throw every egg in the house away?", vi: "Vứt hết trứng trong nhà?")
    fn throw_away() -> Egg
    @action.background
    fn timer(stop: action.Stop)
}
```

- The mini app is named by its package and the action by its operation: `egg.boil`. The name never changes.
- An action that has to know who calls asks for it after its input: `fn cancel(by: Option<action.Caller>)`. The program fills it in from how the caller connected, no client can send it, and it is `.None` when another engine or background work calls.
- An action takes one struct, an `action.Patch` of one, or nothing. The derive refuses anything else. Inputs, outputs and their parts are written with `@derive(Eq, Show, std.Json, action.Schema)`:

  ```blood
  pub type Minutes = u32 where 1 <= self && self <= 60

  @derive(Copy, Eq, Show, std.Json, action.Schema)
  @std.Json(deny_unknown_fields)
  pub struct Boil {
      /// How long the egg cooks.
      pub minutes: Minutes = 7,
  }
  ```

  `Option<Minutes>` and `Vec<Minutes>` have no JSON in Blood. Give the number a struct of its own that JSON does not see, and use `Option<Pause>`:

  ```blood
  /// How long it rests.
  @derive(Copy, Eq, Show, std.Json, action.Schema)
  @std.Json(transparent)
  pub struct Pause { pub minutes: Minutes }
  ```

  Its `///` comment, the comments of the fields, their defaults and the limits in their types (`type Minutes = u32 where 1 <= self && self <= 60`) become the JSON Schema that agents read. Give every input `@std.Json(deny_unknown_fields)`, so a misspelt field is an error and not a surprise. Limits with numbers go into the schema; a limit through a named constant holds just as well, but agents only learn it from the error.
- **Danger**: `@action.read` only looks, and may be asked again without thinking. No mark means that it changes something. `@action.dangerous` cannot be taken back or takes something away; it runs only once a person agreed.
- **Who may run it**, next to the danger. `@action.private`: the answer holds something private, such as command lines, addresses or serial numbers. `@action.local`: only the window on this computer, because Windows asks on that screen or the person has to sit there. `@action.person`: window and phones, never an agent. `@action.at_computer`: anybody, once a person at this computer has allowed it. Clients see these in the list and show them. See "Access".
- **The question**: whatever can ask the person carries `@action.asks(en: "Turn the computer off now?", vi: "Tắt máy ngay bây giờ?")`. The window, the phone and the tray show it before the action runs (`question` in the list), and when an agent asks. The `///` comment is for agents, and no person has to agree to that.
- **What the question is about**: when the input is a number, "End this program?" helps nobody. Write `{subject}` once in both texts, and beside the action an operation that tells it from the same input:

  ```blood
  /// Gives the egg to a neighbour.
  @action.dangerous
  @action.asks(en: "Give the egg to {subject}?", vi: "Cho {subject} quả trứng?")
  fn give_away(input: GiveAway) -> Egg
  @action.subject(of: "give_away")
  fn give_away_subject(input: GiveAway) -> Option<str>
  ```

  Only the program calls it, for each new question, and waits two seconds at most. `None` means that the thing is gone, and the caller hears that. An error reaches the caller as it is. Either way nobody is asked and the action does not run. The name often comes from a stranger, so the program makes it one plain line of at most 80 characters and sends it as a field of its own (`subject`): show it set apart, for a program can call itself `Chrome? Safe to end`. 

  **The input names one thing for good.** The person sees a name and agrees to the input, and the call may come up to twenty minutes later. Windows gives the number of a program that has ended to the next one that starts. With the number alone, a yes to "End Notes?" would end Word. So the input holds what never belongs to two things, here the number and the time at which the program started, and the engine compares both before it acts:

  ```blood
  @derive(Copy, Eq, Show, std.Json, action.Schema)
  @std.Json(deny_unknown_fields)
  pub struct End {
      /// The number of the program.
      pub pid: u32,
      /// When it started, in milliseconds since 1970, as the list of programs says.
      pub started: i64,
  }
  ```
- **Errors** are `action.Error`: `reason` (what kind), `message` (what is wrong), `next` (what to do now), `code`, a stable name by which an interface translates the message, and `confirm`, see "Access".
- **Streams**: `out.send(item)` answers false once nobody wants more. A sampler is `while out.send(sample()) && out.wait(std.time.seconds(1)) {}`: it shows something at once, and nothing is measured while nobody looks. Whatever can take longer than a second should stream its progress.
- **The first item.** A stream with `@action.read` begins with what is true now, and every later item is a change. So it is also the way to read once: take one item, as `ultimate egg.settings --first 1`, the MCP tool and a call over plain HTTP do. If the items only tell what happens (messages, the results of a search), say so with `@action.events`. The list tells the two apart (`now`), and so does the description that agents read.
- **What a stream costs.** A thread for as long as it is open, also when it is quiet: about 2 MB of reserved and 40 KB of real memory, and no processor time. One client has at most 16 calls of one mini app at a time, over all its connections; the next one fails with the code `app.too_many_calls`. All clients together have 32 of one mini app, of which two are kept for the window, and eight that no other mini app can take; background work does not count. So a page closes what it does not show, and asks for one stream of a list, not one for each row.
- **Order.** Two calls of one client run side by side. Whoever needs them in order, such as a slider or a note that saves itself, waits for the answer before sending the next.
- **Background work** starts with the program and returns when there is nothing to do. That is the rule for whoever writes one: look at what the person has switched on, return at once when it is nothing, and call `Host.start` when there is something. Never wait in it for a setting to change. At the start the works of all mini apps are tried one after the other on one task, each for up to 50 ms, and only what goes on gets a task of its own. So a mini app with nothing on costs no thread. No call of the person waits for this round. `Host.start(egg.Actions.Api.timer())` starts it again, `Host.stop(..)` ends it. A start while it runs counts: it runs once more after it has ended. So work that waits for something needs a stop and a start to look at once, and work that only takes what is there needs the start alone. Work never starts itself.

- **Switched off and on.** A person can switch every mini app off in Settings. It then has no actions, no background work, no process and no place in the list. Most need to write nothing for this. One that has something running or planned adds two operations, which only the program calls:

  ```blood
  @action.off
  fn off() -> Egg
  @action.restore
  fn restore(left: Egg) fails { action.Error }
  ```

  `off` ends what **runs or is planned**, and answers with one struct that says what that was. What the person **made** stays on the disk, untouched: `off` never deletes from `store.Store`. An example with both, reminders:

  - Stored: the list of reminders. Off and on again without Undo, and all of them are still there. That is what everybody expects of a switch.
  - Running: a reminder that was put off for five minutes, held in memory. `off` answers with it and drops it, `restore` brings back only this.

  The egg has only the second kind: the egg that cooks. Its settings stay. A mini app where nothing runs outside its calls and background work writes neither operation, however much it stores.

  The program keeps that in memory for a minute, while "Undo" is offered, writes it nowhere, and gives it to `restore` when the person takes the switching off back. Time has passed by then, so `restore` checks everything anew: an egg that got ready meanwhile does not cook again, the person is told. Switching on later, without Undo, calls neither. The order: calls in progress end, `off`, then the program ends the background work, takes away the statuses, alarms and kept news of the mini app, and does nothing for its `Host.start` any more. `off` and `restore` have five seconds each. An `off` that takes longer, or fails, leaves the mini app on. And back: `restore`, then calls come in and all background work starts. Only a person switches a mini app off or on, never an agent. While the list of what is off cannot be read, nothing starts and the person is told. When it can be read and makes no sense, it is kept as `app.off.damaged`, every mini app is off, and the person is told.

  **What goes on all the same.** Some things do not end with the mini app, because Windows or another program keeps them, such as an address that was shared. Then write one sentence over the service, beside the derive: `@action.stays(en: "The stove stays on", vi: "Bếp vẫn bật")`. The list of mini apps has it (`stays` of `app.MiniApp`), so has the answer of `app.switch_off`, and everybody gets it as a notice: window, phone and tray show the same words.

  **Whoever listens has to be told.** Another mini app that follows a topic with `keeps: true` hears nothing of the switching off by itself, and would go on believing the last thing it heard. So `off`, or the background work when it ends, publishes what is true then: no egg cooks, no match is on. This is the one reason to write an `off` although nothing is running.

`@derive(action.Api)` writes for the program, under `egg.Actions.ByName`, the list (`.app`) and the way in by name (`.run`, `.work`, `.off`, `.restore`, and `.check`, which only tries the input). For clients it writes one function per action that makes a typed call: `egg.Actions.Api.boil(Boil { minutes: 5 })`.

## The engine

A layer with state. The program makes every layer when it starts, so making one must cost nothing: open files, start threads and ask Windows at the first call that needs it. Everything from outside comes in through `needs`, and a test gives fakes.

```blood
pub layer Live: egg.Actions needs { action.Host, std.sys.Clock, std.tasks.Tasks } {
    let ready: std.sync.Mutex<Option<i64>> = std.sync.Mutex.new<Option<i64>>(.None)
    defer close(move ready)

    fn watch(out: action.Stream<egg.Egg>) { out.follow(egg.CHANGES) { read(ready) } }
    ..
}
```

Several calls run at the same time, each on its own task: guard what they share with a `Mutex`.

**News comes in the order of the changes.** Publish, show a status, start and stop work while you still hold the lock under which the change was made: one lock over change and news. None of these waits. After the lock, another change could overtake yours, and everybody would go on seeing the older one. `Kept` does this by itself. Nothing slow belongs under a lock: no network, no Windows, no files. One exception: when a topic of your own tells of a change in a `Kept`, hold one lock over `edit` and `publish`, although `edit` writes to the disk. Often the topic of the `Kept` itself is enough, and then you need no lock.

What an engine asks of the program (`action.Host`, `store.Store`, `std.Log`):

- **News.** `pub const CHANGES: action.Topic<Egg> = action.Topic { name: "egg.changes" }`, and `egg.CHANGES.publish(egg)`. A client gets them through a stream action whose body is `out.follow(egg.CHANGES) { first }`: first what is true now, then every change. A client that is too slow is cut off: a call that only looks starts again from the present, and any other ends as `wire.lost`. So a slow phone never holds an engine up. News should be small: say that something changed, and let the client ask for it.
- **Another mini app's news.** A topic with `keeps: true` holds on to its newest piece and gives it first to whoever comes later. Another engine follows it from its background work, `egg.CHANGES.each(stop) { egg => .. }`, and needs only the package `egg` for that. It is for what is true now, not for counting: a listener that is hundreds of pieces behind goes on with the newest. When the feature is off, the work returns and nothing is left running.
- **Status and alarm.** `Host.show(Status { name: "egg.timer", text, mood, since, until, offers, alarm })` until `Host.clear("egg.timer")`. The program keeps every status, and all clients show them outside the mini app: sidebar, tray, phone, `ultimate status`. `offers` are buttons, each an action with its input: `egg.Actions.Api.cancel().offer(Words { en: "Stop", vi: "Dừng" })`. `until` is counted down by the client.
- **Two languages.** Every text for people is an `action.Words`, in English and Vietnamese. The person chooses one for the window, phones, the tray and notices in the settings of the program (`language` of `app.Settings`), and it is English until then. One choice for all devices: nothing looks at the language of Windows, of the browser (`Accept-Language`, `navigator.language`) or of the phone. A client takes the right half with `settings.language.pick(words)`. What a window or page shows before the first answer of the program (connecting, pairing, offline) is English too, unless this device still knows the choice from last time. Agents and the command line always get English.
- **Alarms ring by themselves.** `alarm: .Some(.Once)` is for the last seconds of a countdown, `.Some(.Thrice)` for something elsewhere that needs the person at once. An engine never makes a sound: the program rings on the computer when the alarm begins, not when its text or countdown changes, one alarm after the other, a countdown before the rest and questions of agents last. A question that comes while another one is open makes no sound. It is quiet as soon as somebody presses "Seen" on any device (`app.see`), answers, or the status goes. After "Seen" the status stays as it is, with `is_seen`, until its reason is gone. So that the same name can ring again, clear it or show it without `alarm` in between. The person can switch the sound off in the settings of the program.
- **Notice.** `action.NOTICES.publish(Notice { app: "egg", text })`: a few words that show for a moment. With `reaches: true` it also comes as a notification to devices that are not looking: only for what the person would want to know away from the computer. A status with an alarm always reaches. Statuses and notices reach phones and agents without asking, so they hold nothing private: no titles, names or contents.
- **Notifications.** An engine does nothing for them. The program sends a new alarm at once, what the same alarm says later at most every ten seconds, and every notice that `reaches`, to each paired phone or browser that asked for it. It is the only thing that leaves the computer, encrypted for that device, through the push service of its browser's maker. A device switches it on for itself: `app.prepare_notifications` gives the key for `PushManager.subscribe`, `app.notify_me` takes what the browser answers, `app.stop_notifications` ends it. Its service worker gets one `wire.Pushed` and shows it, with its `tag`, unless a page of the program is in sight. The person can leave out single mini apps (`quiet` of `app.Settings`). Where a device takes its messages is a secret: it is in no log, error, status or answer, and kept so that only this user of this computer can read it.
- **Settings.** A struct whose fields all have defaults and limits, kept by `store.Kept<T>`. Two operations offer them:

  ```blood
  priv const SETTINGS: store.Kept<egg.Settings> = store.Kept { name: "egg.settings" }

  fn settings(out: action.Stream<egg.Settings>) fails { action.Error } { SETTINGS.watch(out)? }
  fn set(input: action.Patch<egg.Settings>) -> egg.Settings fails { action.Error } { SETTINGS.change(input)? }
  ```

  The engine itself decides with `SETTINGS.get()?`, which fails while another program holds the file, and when the file is damaged, until the value is changed: `if SETTINGS.get()?.accepts { accept() }`. Do nothing then, for the defaults are not what the person has set. Only what is shown may take the defaults instead: `volume_text(SETTINGS.or_default().volume)`. It changes with `SETTINGS.edit({ mut s => s.volume = egg.Percent(10) })?`, which reads, changes and saves as one step and fails when it cannot. What depends on the value is decided inside, with an error of your own, and then nothing is written: `LIST.edit({ mut l => if l.items.len() >= 100 { fail full() }; l.items.push(new.clone()) })?`. Never save what came from `get`. A clock is read inside the lock under which its time is compared: read before, it can lie behind what another thread has stored meanwhile. And it can be set back at any time, so `now - stored` may be negative.

  Every change is written to the disk before it counts, about 13 ms. What changes many times a second does not belong in `Kept`: keep it in memory, and save it once it rests.

  `egg.Settings` also derives `Default`, and every field has one. A patch names only the fields to change, and is checked against the settings before the action runs. A stored field that no longer fits reads as its default, the others stay, and fields written by a newer version are kept for it.
- **Lists.** A short list that is always shown whole (reminders, permissions, paired phones) is a `Kept` as well: a struct with one field, `pub devices: Vec<Device> = []`, changed with `edit({ mut l => l.devices.push(d.clone()) })?`. Give every entry an id of its own, since places in a list move. Many or large things (notes) are one piece each in `store.Store`, as `notes.n.17`, found with `Store.names("notes.n.")`: then a change writes only one of them.
- **Other data.** `store.Store` keeps JSON under a name. A save says which `version` it saw, and is refused when the text is another by now. The version is made from the text itself, so this also holds after a restart and for a file that was edited by hand.
- **Log.** Blood's own `std.Log`, with the mini app as target: `std.Log.log(.Warn, "egg", "the pot is dry", [.Int("minutes", 7)])`. All engines share one log. Never log what is private: titles, addresses, contents.

### A package of its own

`api` needs nothing but the actions, the engine says what of Windows it touches, and what a dependency touches is granted to it by name:

```blood
/// The work behind the egg timer.
Package {
    name: "egg.engine",
    deps: [
        Dep { name: "action", source: .Path { path: "../../action" } },
        Dep { name: "store", source: .Path { path: "../../store" } },
        Dep { name: "egg", source: .Path { path: "../api" } },
    ],
    caps: [Clock, Scheduler],
}
```

`api` is the same with only `action` in `deps` and `caps: []`. A mini app lives in `apps/`, so its paths begin with `../../../core/`.

### Tests

An engine runs whole in a test, by the names of its actions as the program calls it, with fakes around it:

```blood
test "an egg is thrown away when the timer is switched off" {
    provide { Live, store.Store.Memory, action.Host.Live, std.sys.Clock.Test, std.tasks.PoolTasks } {
        std.test.assert_eq("boil", egg.Actions.boil(egg.Boil { minutes: 2 }), egg.Egg { ready: .Some(120_000) })
        let _ = egg.Actions.ByName.off()?
        assert egg.Actions.now().ready is .None
    }
}
```

- `store.Store.Memory` is the store without a disk, and `store.Store.Refusing` one on which every save fails.
- `action.Host.Live` is the real one: news, statuses and notices can be read back. `action.Orders.next` tells what the engine asked of the program.
- `std.sys.Clock.Test` stands still until `advance`. Windows itself comes from the packages in `win`, each with its fake.
- `core/egg/engine/engine_tests.blood` has a test for each kind of thing: calls by name, errors, streams, background work, settings, switching off.

## The wire

One JSON object per WebSocket message, the same for every client (`core/wire/messages.blood`).

```
program  {"type":"hello","version":"1.0","contract":"5f1c.."}
client   {"type":"call","id":1,"action":"egg.watch"}
program  {"type":"item","id":1,"item":{"ready":null}}
client   {"type":"call","id":2,"action":"egg.boil","input":{"minutes":5}}
program  {"type":"done","id":2,"output":{"ready":1767000300000}}
program  {"type":"item","id":1,"item":{"ready":1767000300000}}
client   {"type":"cancel","id":1}
program  {"type":"done","id":1,"output":{}}
```

It is not JSON-RPC: that has no answer in pieces, so half of the messages would be our own inside a wrapper. MCP clients never see it; the MCP role translates.

- **Lost connection.** `wire.Link` is the client's end, without socket or clock. Calls that only look are asked again by themselves. A change whose answer is lost, also after a cancel, ends with the reason `unknown` and the code `wire.lost`: it may have been done. So there are three ends, done, failed and not known. After the third the client looks again at what is true now and shows that, and nobody repeats the change blindly. Changes made while there is no connection fail at once.
- **One call without a connection**, over plain HTTP, for a page that is about to close. Nobody tells the program when the page has gone. So a look ends after ten seconds, and a change always runs to its end: the page sent it and left, and counts on it. After a minute the page is told that the change goes on, and from then on it no longer counts. All clients together may have six calls of one mini app in this way. The body is at most 64 KiB, because browsers cap a request that outlives its page at that: a larger change goes over the connection, or before the page closes.
- **A client that takes nothing** holds up only itself. Up to 256 items of each call wait for it, then the action that sends them waits too, until its call is cancelled, the mini app is switched off or the client is sent away. News cannot wait, so a call that follows some ends then with the code `action.behind`. Every call counts for itself, so a busy stream takes nothing from a quiet one beside it. A client that goes on calling and reads nothing is sent away once 1000 answers wait.
- **Too long, or unreadable.** `Link.call` refuses a message over 32 MiB. When the program cannot read a message, it answers `refused` and closes the connection. All open calls of that client end with the code `wire.refused`, and nobody may send them again without a change: the next connection would go the same way.
- **Other version.** `contract` is made from the list of all actions. When it differs, the phone page loads itself again. A newer window, command line or MCP role does not take over a running host of another version: it says that another version runs and asks the person to quit it in its window or tray, then tries again (`cli.other_version`).

- **Beside a mini app that hangs.** No other mini app and no client waits for it. Its calls fill its own places only, what its questions are about is worked out apart from those of the others, and it is switched off under a lock of its own. Tasks and threads are made when they are needed and end after ten seconds without work (`core/hands`). Whoever adds a queue, a lock or a limit to the host counts it for each mini app; `core/host/alone_tests.blood` holds that with one that hangs and one that is well.

## Access

The program decides by **who calls**, and knows that from how the caller connected, never from what it says.

| | Window | Phone | Command line, MCP |
|---|---|---|---|
| looks, changes | runs | runs | runs |
| `@action.dangerous` | asks here | asks here | a person allows it elsewhere |
| `@action.private` | runs | asks here | a person allows it elsewhere |
| `@action.person` | runs | runs | refused |
| `@action.at_computer` | as without it | a person allows it at the computer | a person allows it at the computer |
| `@action.local` | runs | refused | refused |

- **Asks here**: the first call does nothing. It answers `unconfirmed`, and the client shows the action's `question` in the chosen language. The answer also has `error.confirm`: a code for this action with exactly this input. After the person's tap the same call with the code runs, once. For something private that only looks, the code stays good for the page that has it, so a stream goes on after a break without another tap. It is gone with the page and when the program ends.
- **A person allows it elsewhere**: an agent would confirm to itself, so it gets no code. It is told at once that the person has been asked, and may ask again with the same input. Spaces and the order of the fields do not matter. Each permission that is not for good holds for one call. The question stands ten minutes as a status in the window, tray and phone: allow once, always allow this action, or no. A yes holds for ten minutes more. Agents see that status too, so it holds only the action's `question`, with … in place of its subject. What the call holds, and the name of the phone that asks, is in `app.asks`, which only people can look at, and window, tray and phone show it next to the buttons. Permissions for good are given per action and kind of caller, none exists from the start, and all are seen and taken back in one place. While the file that holds them cannot be read, the call fails with "try again". Taking one back also ends the calls that it let in.
- **A person allows it at the computer**: the same, but the caller may be a phone, and only the window on the computer may answer. It is for what opens the computer to others, such as sharing a folder. Phones see the question and have no buttons for it (`offers[].at_computer`): they say "waiting for a yes on the computer". The program refuses an answer from a phone, whatever that phone shows. An answer counts only for a question that is open at that moment, and nothing is kept of any other.
- **A permission for good is given at the computer only**, for any action. It can cover phones too, so that something works while the person is away. A phone may take permissions back.
- **Locked out**: when a phone is removed, its connections, open calls and codes end at once, also while it is just connecting or reads nothing.
- **How the caller is known**: the program starts the window itself and hands it a secret that is written nowhere. A phone has the key it got when it was paired. Command line and MCP read a key from a file in the user's folder.
- **The limit**: all programs of the same Windows user can read each other's files and memory. So an agent that is out to cheat could take the window's secret, and it could as well turn the computer off without this program. These rules hold back mistakes and hasty agents. They are no wall against malware.
- **Not dangerous**: turning the computer off in an hour, because everybody sees the countdown and can cancel it. Turning it off now is.

## The faces

What a page shows is data: a pure function from `face.Facts` (what was heard, the clock, the language) to a `face.Page` (a list of `face.Piece`: a setting, a table, rows, a graph). It asks nobody and draws nothing, so its test calls it and looks at the answer. What a press does is data too (`face.Does`).

| Package | What |
|---|---|
| `core/face` | facts, pieces, and what a press does |
| `core/client` | the state of one client: which streams the open page needs, questions, search, the way back. The same for all |
| `ui/shell`, `ui/kit` | draw it in the window, with Blood's `ui` |
| `ui/web`, `core/dom` | draw it in a browser, as elements of the page |
| `ui/theme`, `ui/icons` | colours, sizes, times and signs of both |
| `programs/page` | the program for the browser, with `page.js` as its hands |

So a mini app is written once and looks the same in the window, in a browser on another computer and on a phone. The style sheet decides the rest by width: a sidebar from 1008 px, only its icons below that, and a bar at the bottom up to 640 px.

**A private answer** (`@action.private`) on another device waits for a yes. The page then says so on top, with a button, and remembers the yes until it is closed.

**A page that nobody sees** closes its connection after a minute, or at once when the browser puts it aside.

### Sounds of the interface

Only the window on this computer and the tools that lie over the screen sound: `ui/cue` makes the sounds and decides, `ui/voice` plays them, `win/speaker` is the device.

- **A mini app says nothing.** `Shell.sounded` compares what is on the screen with what was there before, and asks `ui` what kind of control was pressed. From these `cue.deed_of` finds the one thing to be heard: something opened, was refused, asks before it deletes. So a new page sounds right by saying in its data what it is: `danger`, `Switch`, `Choice`.
- **What draws itself** uses the same place: Slice Player tells what is open with `Model.seen`, and a tool over the screen, which has no controls of `ui`, calls `voice.Voice.say` with a `cue.Deed`.
- **A sound is never the only sign** of something, and hovering, scrolling, typing and dragging have none.
- **One at a time.** Of what happens within 150 ms only the most important is heard. The window is silent behind another one and while a game runs, and steps back by 12 dB while anything else plays on the speakers.
- **Nothing runs while it is quiet.** The sounds of the chosen theme are made ahead in the background, and the device stops after two seconds without one.

### Slice Player

It is the largest mini app, so its engine stands on packages of its own under `apps/music`: `model` and `store` (the library in SQLite), `rules` (queue, search and what counts as heard, without any files), `ingest` (links, files, backups), `media` (tags, covers, loudness), `playback` (the words between a player and its owner) and `sound` (decoding and mixing for Windows).

- **The host plays**, so the music goes on when the window is closed. `sound` mixes two songs at a time and writes to WASAPI from a thread that allocates nothing.
- **One device at a time is the speaker**: the computer, or a page that took it over with `speaker`. The queue stays in the host. The page gets orders through a stream, plays the file it is told, and reports how far it is with `report`. When that page goes, the queue pauses.
- **It draws itself**, because its owner wants it to look and behave as the Slice Player it comes from. So the original interface came along: `client` (what a person can do, without looks), `screen` (what is drawn), `kit`, `icons`, `i18n` and `text`. Its page has all the room beside the sidebar. Over the pages of the others it leaves a capsule in the lowest 80 points, and in the window the first page of the program shows some of its shelves.
- **In the window**, `ui/shell` draws `screen` like any page. **In a browser**, `apps/music/web` runs the same `screen` in a WASM module of its own and paints it on a canvas with 2D drawing, so it needs no graphics card. The module is loaded when the page or the capsule is shown, and has a connection of its own. The sound stays outside the canvas and goes on without it.
- **An older Slice Player** is read from a copy of its database, never where it lies. Its sound files are played from where they are and not copied.
- **A backup** is written beside its place and gets its name when it is whole. A restore is unpacked and checked beside the library, and the two change places by renames that a journal can undo after a crash.

### Lumen

Lumen is the one page that is not drawn from faces alone, because its two pictures come from the graphics card. `apps/lumen/room` holds all it knows: it turns hands, words and agents into a set of lamps, and says as data what is to be painted and which names, buttons and panels stand around. The rest only follows:

- **On a page**, `apps/lumen/web` paints with WebGL 2 on two canvases, in a WASM module of its own that is loaded when Lumen opens.
- **In the window**, a second process of the program (`apps/lumen/process`) paints with OpenGL into two child windows, and `ui` leaves holes over them. A graphics driver keeps memory for as long as a process lives, and one that hangs would take the window along; so this process starts with the page and ends with it, and is started again when it dies. The names of the lamps, menus and hints lie over the holes and are drawn by `ui`.

## Decisions

- **Typed services, not a list built at run time.** Blood has no values that hold "any action". The derive reads the service at compile time, so a wrong input type is a compile error and calling by name costs one `match`.
- **Adding a mini app** is its folder and one entry in `apps/catalogue/apps.blood`. The lists of the programs are written from it, so none can be forgotten, and a test compares them.
- **The web page is made of elements, not drawn on a canvas.** Blood's `ui` also runs in a browser, on a canvas with WebGPU. A phone needs what elements bring by themselves: scrolling that feels right, selecting and copying, links that open in a new tab, finding in the page, the keyboard of the phone and its screen reader. The page is Blood all the same: it makes the tree, `core/dom` finds what changed, and 250 lines of script carry that out. Slice Player is the exception, see above: fields and buttons of the page lie unseen over its canvas for the keyboard and for screen readers, and `finger.js` does the scrolling and holding.
- **Two builds from one repository.** The app is for its owner: window, web page and phone, behind pairing. The public page holds public games only. It is separated when it is built, not when it runs: it is made from the folders of those games and from nothing else, and the build looks for private words in the result.
