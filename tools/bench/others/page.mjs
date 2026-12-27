// One page of charts and numbers for people, from the summaries the tool wrote. No network, one file.
//   node page.mjs <runs folder> <pictures folder> <out.html>
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [runs, pictures, out] = process.argv.slice(2);
if (!out) { console.error("usage: node page.mjs <runs> <pictures> <out.html>"); process.exit(2); }

const parts = ["servers", "host", "windows", "known", "notes", "compiler", "host-rest"];
const summaries = {};
for (const part of parts) {
  const file = join(runs, part, "summary.json");
  if (existsSync(file)) summaries[part] = JSON.parse(readFileSync(file, "utf8"));
}
const lines = (file) => existsSync(file) ? readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
const load = lines(join(runs, "load", "load.jsonl"));
const stress = lines(join(runs, "stress", "stress.jsonl"));
const sitting = (part) => {
  const file = join(runs, part, "sittings.jsonl");
  if (!existsSync(file)) return null;
  const all = lines(file);
  return all[all.length - 1] ?? null;
};
const machine = sitting("servers")?.computer ?? {};

const row = (part, subject, measure) => (summaries[part] ?? []).find((r) => r.subject === subject && r.measure === measure);
const median = (part, subject, measure) => row(part, subject, measure)?.median;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function spoken(value, unit) {
  if (value === undefined) return "not measured";
  if (unit === "ms") return value >= 1000 ? (value / 1000).toFixed(2) + " s" : value < 1 ? (value * 1000).toFixed(0) + " µs" : value >= 100 ? value.toFixed(0) + " ms" : value.toFixed(1) + " ms";
  if (unit === "bytes") { if (value >= 1e9) return (value / 1e9).toFixed(2) + " GB"; if (value >= 1e6) { const mb = value / 1e6; return mb.toFixed(mb >= 100 ? 0 : 1) + " MB"; } return (value / 1000).toFixed(0) + " kB"; }
  return value.toFixed(1) + " " + unit;
}
const m = (part, subject, measure) => { const r = row(part, subject, measure); return r ? spoken(r.median, r.unit) : "not measured"; };

function chart(name, alt) {
  const light = join(pictures, name + "-light.svg");
  const dark = join(pictures, name + "-dark.svg");
  if (!existsSync(light) || !existsSync(dark)) return "";
  const clean = (s) => s.replace(/<\?xml[^>]*\?>/, "").trim();
  return `<figure class="chart">
<div class="only-light">${clean(readFileSync(light, "utf8"))}</div>
<div class="only-dark">${clean(readFileSync(dark, "utf8"))}</div>
<figcaption>${esc(alt)}</figcaption>
</figure>`;
}

function table(part, subjects, measures) {
  const rows = [];
  for (const [subject, name] of subjects) {
    for (const [measure, label] of measures) {
      const r = row(part, subject, measure);
      if (!r) continue;
      rows.push(`<tr><td>${esc(name)}</td><td>${esc(label)}</td><td class="num">${esc(spoken(r.median, r.unit))}</td><td class="num">${esc(spoken(r.best, r.unit))}</td><td class="num">${esc(spoken(r.near_worst, r.unit))}</td><td class="num">${esc(spoken(r.worst, r.unit))}</td><td class="num">${r.count}</td></tr>`);
    }
  }
  return `<details><summary>All numbers</summary><div class="scroll"><table><thead><tr><th>Program</th><th>What</th><th>Median</th><th>Best</th><th>95 %</th><th>Worst</th><th>Runs</th></tr></thead><tbody>${rows.join("")}</tbody></table></div></details>`;
}

const loadBy = {};
for (const r of load) {
  const key = r.server + "|" + r.connections + "|" + r.path;
  (loadBy[key] ??= []).push(r.calls_a_second);
}
const loadMed = (server, connections, path) => {
  const a = loadBy[server + "|" + connections + "|" + path];
  if (!a) return 0;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
const loadTable = `<details><summary>All numbers</summary><div class="scroll"><table><thead><tr><th>Server</th><th>Open connections</th><th>Answer</th><th>Calls a second (median)</th></tr></thead><tbody>` +
  ["server-blood", "server-node", "server-bun"].flatMap((s) => [1, 16, 64].flatMap((c) => ["/hello", "/text"].map((p) => `<tr><td>${s}</td><td class="num">${c}</td><td>${p}</td><td class="num">${Math.round(loadMed(s, c, p)).toLocaleString("en-US")}</td></tr>`))).join("") +
  `</tbody></table></div></details>`;

let killedSeen = 0;
const stressRows = stress.map((r) => {
  if (r.test === "at-once") return `<tr><td>1,000 calls at the same moment</td><td>${r.answers["200"] ?? 0} of ${r.calls} answered in ${r.ms.toFixed(0)} ms; still answering afterwards: ${r.answers_afterwards ? "yes" : "no"}</td></tr>`;
  if (r.test === "two") return `<tr><td>Two hosts started together, ${r.times} times</td><td>one stayed and answered: ${r.one_stayed_and_answered} of ${r.times}</td></tr>`;
  const which = killedSeen++ === 0 ? "new notes program" : "old notes app";
  return `<tr><td>Killed while saving, ${r.times} times (${which})</td><td>torn notes: ${r.torn}; older than the last confirmed save: ${r.older_than_promised}; confirmed saves: ${r.saves}</td></tr>`;
}).join("");

const compilerRows = [["check-clean", "Check, nothing built before"], ["test-clean", "Test, nothing built before"], ["build-clean", "Release build, nothing built before"], ["build-same", "Release build, nothing changed"], ["build-leaf", "Release build, one line changed in a leaf"], ["build-core", "Release build, one line changed in a core package"], ["test-same", "Test, nothing changed"], ["test-core", "Test, one line changed in a core package"]]
  .map(([s, label]) => { const t = row("compiler", s, "work.time"), p = row("compiler", s, "work.processor_time"), c = row("compiler", s, "work.highest_committed"); return t ? `<tr><td>${label}</td><td class="num">${spoken(t.median, "ms")}</td><td class="num">${spoken(p.median, "ms")}</td><td class="num">${spoken(c.median, "bytes")}</td><td class="num">${t.count}</td></tr>` : ""; }).join("");

const hostRest = summaries["host-rest"] ? [["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["rest.processor_cycles", "Processor cycles a second"], ["rest.context_switches", "Context switches a second"], ["rest.written", "Bytes written a second"]].map(([k, label]) => { const r = row("host-rest", "ultimate-rest", k); return r ? `<tr><td>${label}</td><td class="num">${esc(spoken(r.median, r.unit))}</td><td class="num">${r.count}</td></tr>` : ""; }).join("") : "";

const busy = ["servers", "host", "windows", "known", "notes"].map((part) => {
  const a = (summaries[part] ?? []).filter((r) => r.measure === "computer.busy").map((r) => r.median);
  return a.length ? `${part}: ${Math.min(...a).toFixed(0)}–${Math.max(...a).toFixed(0)} %` : "";
}).filter(Boolean).join("; ");

const cards = [
  ["The host starts and answers in", m("host", "ultimate", "start.first_answer"), "from nothing to the first answer"],
  ["The host at rest holds", m("host", "ultimate", "memory.private_working_set"), "private working set, 10 s after the calls"],
  ["The same small window, start to finished", m("windows", "window-blood", "start.window_finished"), "Blood; Electron: " + m("windows", "window-electron", "start.window_finished")],
  ["The same small window, memory of its own", m("windows", "window-blood", "memory.private_working_set"), "Blood; Electron: " + m("windows", "window-electron", "memory.private_working_set")],
  ["A small server, start to first answer", m("servers", "server-blood", "start.first_answer"), "Blood; Node.js: " + m("servers", "server-node", "start.first_answer")],
  ["A small server, memory of its own", m("servers", "server-blood", "memory.private_working_set"), "Blood; Node.js: " + m("servers", "server-node", "memory.private_working_set")],
  ["Notes: list 500 notes", m("notes", "notes-new", "call.list.median"), "Blood; old app on Bun: " + m("notes", "notes-old", "call.list.median")],
  ["Release build of the host, nothing built before", m("compiler", "build-clean", "work.time"), "Blood compiler"],
];

const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ultimate app — benchmarks</title>
<style>
:root { --sheet: #100f0f; --card: #1c1b1a; --text: #cecdc3; --soft: #b7b5ac; --line: #343331; --blood: #4385be; --others: #9f9d96; }
html[data-theme="light"] { --sheet: #fffcf0; --card: #f2f0e5; --text: #100f0f; --soft: #575653; --line: #dad8ce; --blood: #205ea6; --others: #878580; }
* { box-sizing: border-box; }
body { margin: 0; background: var(--sheet); color: var(--text); font: 16px/1.55 system-ui, "Segoe UI", sans-serif; }
main { max-width: 920px; margin: 0 auto; padding: 40px 20px 80px; }
header { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
h1 { font-size: 30px; line-height: 1.2; margin: 0 0 6px; }
h2 { font-size: 22px; margin: 48px 0 8px; }
h3 { font-size: 17px; margin: 24px 0 6px; }
p { margin: 8px 0; }
.lead { color: var(--soft); font-size: 17px; max-width: 70ch; }
button { background: var(--card); color: var(--text); border: 1px solid var(--line); border-radius: 8px; padding: 8px 12px; font: inherit; cursor: pointer; }
button:hover { border-color: var(--blood); }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; margin: 28px 0 8px; }
.card { background: var(--card); border: 1px solid var(--line); border-radius: 12px; padding: 14px 16px; }
.card .big { font-size: 26px; font-weight: 650; color: var(--blood); line-height: 1.2; }
.card .what { font-size: 13px; color: var(--soft); margin-top: 4px; }
.chart { margin: 18px 0; }
.chart svg { width: 100%; height: auto; display: block; border-radius: 10px; }
.chart figcaption { font-size: 13px; color: var(--soft); margin-top: 6px; }
html[data-theme="dark"] .only-light { display: none; }
html[data-theme="light"] .only-dark { display: none; }
details { margin: 12px 0; border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; background: var(--card); }
summary { cursor: pointer; color: var(--soft); }
.scroll { overflow-x: auto; }
table { border-collapse: collapse; width: 100%; font-size: 14px; margin-top: 8px; }
th, td { text-align: left; padding: 5px 8px; border-bottom: 1px solid var(--line); white-space: nowrap; }
th { color: var(--soft); font-weight: 600; }
td.num, th.num { text-align: right; font-variant-numeric: tabular-nums; }
.note { border-left: 3px solid var(--blood); padding: 6px 12px; background: var(--card); border-radius: 0 8px 8px 0; }
.reveal { opacity: 0; transform: translateY(10px); transition: opacity .5s ease, transform .5s ease; }
.reveal.in { opacity: 1; transform: none; }
svg path[fill] { transform-box: fill-box; transform-origin: left center; animation: grow .9s cubic-bezier(.2,.7,.2,1) both; }
@keyframes grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
@media (prefers-reduced-motion: reduce) { .reveal { opacity: 1; transform: none; transition: none; } svg path[fill] { animation: none; } }
footer { margin-top: 56px; color: var(--soft); font-size: 13px; }
</style>
</head>
<body>
<main>
<header>
<div>
<h1>Ultimate app — what it weighs and how fast it is</h1>
<p class="lead">Measured on one PC with the same tool for every program, in the same rounds, in mixed order. Shorter bars and smaller numbers are better. Blue is Blood; grey is everything else.</p>
</div>
<button id="theme" type="button" aria-label="Switch between light and dark">Light / dark</button>
</header>

<div class="cards">
${cards.map(([what, big, small]) => `<div class="card"><div class="big">${esc(big)}</div><div class="what">${esc(what)}<br>${esc(small)}</div></div>`).join("")}
</div>

<p class="note">The PC was shared with other sessions' agents while these numbers were taken (processor busy ${esc(busy)}). They are real measurements, but not yet from a quiet PC, and no second night has confirmed them. Treat them as a first full pass.</p>

<h2 class="reveal">A small server: Blood, Node.js and Bun</h2>
<p class="reveal">The same two answers — a few bytes of JSON and 100,000 bytes of text — from one process each, asked 2,500 times per run. Blood starts fastest and holds the least memory; Node.js and Bun answer single calls about as fast.</p>
${chart("server-start", "Start until the first answer, median.")}
${chart("server-memory", "Memory of its own, median.")}
${chart("server-call", "One small call after another, median.")}
${table("servers", [["server-blood", "Blood"], ["server-node", "Node.js"], ["server-bun", "Bun"]], [["start.ready", "Start until ready"], ["start.first_answer", "Start until first answer"], ["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["count.processes", "Processes"], ["count.threads", "Threads"], ["rest.processor_cycles", "Processor cycles a second at rest"], ["rest.context_switches", "Context switches a second at rest"], ["call.hello.median", "Small call, median"], ["call.hello.near_worst", "Small call, 95 %"], ["call.text.median", "100 kB call, median"], ["call.text.near_worst", "100 kB call, 95 %"]])}

<h3 class="reveal">Many callers at once</h3>
<p class="reveal">A separate load tool (oha) asks each server from 1, 16 and 64 open connections for 5 seconds, after a 1-second warm-up, five rounds in mixed order.</p>
${loadTable}

<h2 class="reveal">The same small window: Blood, Windows' own controls, Tauri, Electron</h2>
<p class="reveal">One window, 900 × 600, dark: a text field, a button and a list of 5,000 rows of which only the visible ones are drawn. Four programs show the same thing. Windows' own controls in C are the lower bound; Electron and Tauri bring a browser, which the others do not.</p>
${chart("window-start", "Start until the window is finished, median.")}
${chart("window-memory", "Memory of its own, median, all processes together.")}
${table("windows", [["window-blood", "Blood"], ["window-win32", "Windows' own controls, in C"], ["window-tauri", "Tauri"], ["window-electron", "Electron"], ["window-electron-10-lazy", "Electron, 10 pages on demand"], ["window-electron-10", "Electron, 10 pages at once"]], [["start.window_visible", "Window visible"], ["start.window_finished", "Window finished"], ["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["count.processes", "Processes"], ["count.threads", "Threads"], ["rest.processor_cycles", "Processor cycles a second at rest"], ["rest.context_switches", "Context switches a second at rest"], ["rest.written", "Bytes written a second at rest"]])}

<h3 class="reveal">One page or ten in Electron</h3>
<p class="reveal">Ten pages loaded at the start, ten loaded each when first opened, and one. If the lazy version pays nothing for its other nine pages, the difference is what the first page costs, not what the others cost.</p>
${chart("pages-start", "Start until the window is finished, median.")}
${chart("pages-memory", "Memory of its own, median, only the first page open.")}

<h2 class="reveal">Programs people know</h2>
<p class="reveal">Notepad++, VSCodium and Joplin, each with its own settings folder and one small file open or none. They do far more than our small window; the numbers say what a full editor or notes program costs.</p>
${chart("known-start", "Start until the window is finished, median.")}
${chart("known-memory", "Memory of its own, median, all processes together.")}
${table("known", [["notepad++", "Notepad++"], ["vscodium", "VSCodium"], ["joplin", "Joplin"]], [["start.window_visible", "Window visible"], ["start.window_finished", "Window finished"], ["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["count.processes", "Processes"], ["count.threads", "Threads"], ["rest.processor_cycles", "Processor cycles a second at rest"], ["rest.context_switches", "Context switches a second at rest"], ["rest.written", "Bytes written a second at rest"]])}

<h2 class="reveal">Notes on disk: the new program beside the old app</h2>
<p class="reveal">The same 500 small notes and one large note, the same requests. The new program also packs lists, pins and changes, and waits until the disk has a save before it answers; the old app does neither. The first list after a start is shown apart from later ones.</p>
${chart("notes-open", "Open the large note, median.")}
${chart("notes-list", "First list of 500 notes after a start, median.")}
${chart("notes-save", "Save a small note, median.")}
${table("notes", [["notes-new", "Blood"], ["notes-old", "The old app, on Bun"]], [["start.ready", "Start until ready"], ["start.first_answer", "Start until first answer"], ["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["count.threads", "Threads"], ["rest.processor_cycles", "Processor cycles a second at rest"], ["call.pins.median", "Pins, median"], ["call.list.first", "First list of 500, median"], ["call.list.median", "Later list of 500, median"], ["call.open_small.median", "Open a small note, median"], ["call.open_large.median", "Open the large note, median"], ["call.save_small.median", "Save a small note, median"], ["call.save_large.median", "Save the large note, median"]])}

<h2 class="reveal">The host without a window</h2>
<p class="reveal">The program that runs all the time, answers the window, phones, the command line and agents. Two calls are timed: one to the egg mini app and one to settings, 1,000 each per run.</p>
${table("host", [["ultimate", "Ultimate host"]], [["start.ready", "Start until ready"], ["start.first_answer", "Start until first answer"], ["memory.private_working_set", "Private working set"], ["memory.working_set", "Working set"], ["memory.committed", "Committed"], ["count.processes", "Processes"], ["count.threads", "Threads"], ["rest.processor_cycles", "Processor cycles a second at rest"], ["rest.context_switches", "Context switches a second at rest"], ["call.egg.now.median", "egg.now call, median"], ["call.egg.now.near_worst", "egg.now call, 95 %"], ["call.app.settings.median", "app.settings call, median"], ["call.app.settings.near_worst", "app.settings call, 95 %"]])}
${hostRest ? `<h3 class="reveal">Left alone for three minutes</h3><p class="reveal">Five runs, each left alone for one minute and then watched for three more.</p><details open><summary>All numbers</summary><div class="scroll"><table><thead><tr><th>What</th><th class="num">Median</th><th class="num">Runs</th></tr></thead><tbody>${hostRest}</tbody></table></div></details>` : ""}

<h2 class="reveal">What happens when things go badly</h2>
<p class="reveal">Each test starts and ends its own programs. Nothing here touches the real PC settings or anybody's files.</p>
<details open><summary>All numbers</summary><div class="scroll"><table><thead><tr><th>Test</th><th>Result</th></tr></thead><tbody>${stressRows}</tbody></table></div></details>

<h2 class="reveal">Blood itself: building the host</h2>
<p class="reveal">The compiler on our own program, five runs each. "Clean" means no database and no objects; the fetched packages stay, so no download is timed. One line changed is one real line added to a file before the build.</p>
<details open><summary>All numbers</summary><div class="scroll"><table><thead><tr><th>Case</th><th class="num">Time, median</th><th class="num">Processor time</th><th class="num">Highest committed</th><th class="num">Runs</th></tr></thead><tbody>${compilerRows}</tbody></table></div></details>

<h2 class="reveal">How it was measured</h2>
<p class="reveal">One life of a program: clear its own files, start it suspended inside a Windows job of its own so everything it starts is counted and ended with it, let it go, wait for its own sign (a file, a printed line, or a window whose picture stops changing), leave it alone, read memory, watch it doing nothing, end it. In every round each program has one turn, in an order shuffled from a written-down seed. Warm-up rounds are kept in the raw data and in no number.</p>
<p class="reveal">Shown: median, best, 95th percentile (a run that happened, not a value between two), worst, count. Memory is the sum of private working sets over all processes of the program; working set and committed are shown beside it. Processor time at rest is counted in cycles because Windows' processor times move in steps of 15.6 ms. Every sample records whether all processes ran at normal priority and how busy the whole PC was.</p>
<p class="reveal">Machine: ${esc(machine.processor ?? "")}, ${machine.processors ?? "?"} threads, ${((machine.memory ?? 0) / 1e9).toFixed(0)} GB, ${esc(machine.graphics ?? "")}, Windows build ${esc(machine.windows_build ?? "")}, power plan ${esc(machine.power_plan ?? "")}, screen ${esc(machine.screen ?? "")}. Blood 0.0.23, release builds. Tool commit 2b5a60f; host and compiler at ce4a73a; notes program at 2980fb8.</p>
<p class="reveal">Repeat: <code>bench run &lt;plan.json&gt; &lt;folder&gt;</code>, then <code>bench show &lt;folder&gt;</code> and <code>bench draw &lt;runs&gt; &lt;pictures&gt;</code>. The plans and the programs compared live in <code>tools/bench</code>.</p>

<footer>Made from the JSON the tool wrote. No number was typed by hand.</footer>
</main>
<script>
const root = document.documentElement;
const saved = localStorage.getItem("bench-theme");
if (saved) root.dataset.theme = saved;
document.getElementById("theme").addEventListener("click", () => {
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  localStorage.setItem("bench-theme", root.dataset.theme);
});
const watch = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) { e.target.classList.add("in"); watch.unobserve(e.target); } }, { threshold: 0.08 });
for (const el of document.querySelectorAll(".reveal")) watch.observe(el);
</script>
</body>
</html>
`;
writeFileSync(out, html, "utf8");
console.log("wrote", out, html.length, "bytes");
