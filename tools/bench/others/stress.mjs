// What happens when things go badly. Each test prints one line of JSON. It starts and ends its own programs only.
//   node stress.mjs at-once <calls> <folder> <ultimate.exe>        many calls in the same moment
//   node stress.mjs two <times> <folder> <ultimate.exe>            two hosts started together: one must stay, one must go
//   node stress.mjs killed <times> <folder> <command...>           a notes program killed while it saves: is the note whole?
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { request } from "node:http";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const [test, count, folder, ...command] = process.argv.slice(2);
const times = Number(count);

function start(args, environment = {}) {
  const child = spawn(args[0], args.slice(1), { stdio: "ignore", windowsHide: true, env: { ...process.env, ...environment } });
  child.ended = new Promise((resolve) => child.once("exit", resolve));
  return child;
}
async function sign(file, limit = 20_000) {
  const until = Date.now() + limit;
  while (Date.now() < until) {
    if (existsSync(file)) {
      const text = readFileSync(file, "utf8");
      if (text) return text;
    }
    await sleep(2);
  }
  throw new Error(`no ${file}`);
}
function ask(port, method, path, headers, body) {
  return new Promise((resolve, reject) => {
    const sent = request({ host: "127.0.0.1", port, method, path, headers, agent: false }, (answer) => {
      let text = "";
      answer.setEncoding("utf8").on("data", (part) => (text += part)).on("end", () => resolve({ status: answer.statusCode, version: answer.headers.etag, text })).on("error", reject);
    });
    sent.on("error", reject).end(body);
  });
}
const card = join(folder, "host.json");
const host = () => start([...command, "host"], { ULTIMATE_HOME: folder });
const call = ({ port, command_line: key }) =>
  ask(port, "POST", "/api/call", { authorization: `Bearer ${key}`, "content-type": "application/json" }, JSON.stringify({ type: "call", id: 1, action: "egg.now", input: {} }));

if (test === "at-once") {
  rmSync(card, { force: true });
  const child = host();
  const own = JSON.parse(await sign(card));
  await call(own);
  const started = performance.now();
  const answers = await Promise.allSettled(Array.from({ length: times }, () => call(own)));
  const ms = performance.now() - started;
  const kinds = {};
  for (const a of answers) {
    const kind = a.status === "fulfilled" ? a.value.status : a.reason.code;
    kinds[kind] = (kinds[kind] ?? 0) + 1;
  }
  const alive = (await call(own)).status === 200;
  child.kill();
  await child.ended;
  console.log(JSON.stringify({ test, calls: times, ms, answers: kinds, answers_afterwards: alive }));
}

if (test === "two") {
  let good = 0;
  for (let i = 0; i < times; i++) {
    rmSync(card, { force: true });
    const both = [host(), host()];
    const first = await Promise.race([...both.map((c, n) => c.ended.then(() => n)), sleep(20_000).then(() => -1)]);
    if (first >= 0) {
      const other = both[1 - first];
      const answer = await call(JSON.parse(await sign(card))).catch(() => ({}));
      if (answer.status === 200 && other.exitCode === null) good++;
    }
    for (const child of both) child.kill();
    await Promise.all(both.map((c) => c.ended));
  }
  console.log(JSON.stringify({ test, times, one_stayed_and_answered: good }));
}

if (test === "killed") {
  const address = join(folder, "address.txt");
  const note = join(folder, "docs", "killed.md");
  const path = "/api/file?root=docs&path=killed.md";
  const write = (n) => {
    const text = `${n}\n${"A line that is saved again and again.\n".repeat(5000)}`;
    return text + createHash("sha256").update(text).digest("hex");
  };
  const read = () => {
    const text = readFileSync(note, "utf8");
    const whole = text.length > 64 && createHash("sha256").update(text.slice(0, -64)).digest("hex") === text.slice(-64);
    return whole ? parseInt(text) : -1;
  };
  const counts = { torn: 0, older_than_promised: 0, saves: 0 };
  let number = 0;
  writeFileSync(note, write(number));
  for (let i = 0; i < times; i++) {
    rmSync(address, { force: true });
    const child = start(command);
    const port = Number(new URL(await sign(address)).port);
    let { version } = await ask(port, "GET", path, {});
    let promised = number;
    const dies = sleep(5 + ((i * 37) % 80)).then(() => child.kill());
    for (;;) {
      const next = number + 1;
      const body = write(next);
      const answer = await ask(port, "PUT", path, { "if-match": version, "content-length": Buffer.byteLength(body) }, body).catch(() => null);
      number = next; // Perhaps saved although nobody was told
      if (!answer) break;
      if (answer.status > 299) throw new Error(`refused with ${answer.status}`);
      counts.saves++;
      promised = next;
      version = answer.version;
    }
    await dies;
    await child.ended;
    const found = existsSync(note) ? read() : -1;
    if (found < 0) {
      counts.torn++;
      writeFileSync(note, write(number));
    } else if (found < promised) counts.older_than_promised++;
  }
  console.log(JSON.stringify({ test, times, program: command[0].split(/[\\/]/).pop(), ...counts }));
}
