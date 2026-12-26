// How many calls the small servers answer when many ask at once.
// node load.mjs <oha.exe> <results.jsonl> <rounds> <seconds> <name>=<command> ...
// Mixed order in each round, a new process each time, one line for each measurement. Goes on after a stop.
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, readFileSync } from "node:fs";

const [oha, out, rounds, seconds, ...given] = process.argv.slice(2);
const servers = given.map((text) => ({ name: text.slice(0, text.indexOf("=")), command: JSON.parse(text.slice(text.indexOf("=") + 1)) }));
const cases = servers.flatMap((server) => [1, 16, 64].flatMap((connections) => ["/hello", "/text"].map((path) => ({ server, connections, path }))));
const key = (r) => `${r.round} ${r.server} ${r.connections} ${r.path}`;
const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").slice(0, -1).map((line) => key(JSON.parse(line))) : []);

let seed = 20261226;
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;

for (let round = 0; round < Number(rounds); round++) {
  const order = cases.map((one) => [random(), one]).sort((a, b) => a[0] - b[0]).map((pair) => pair[1]);
  for (const { server, connections, path } of order) {
    const row = { round, server: server.name, connections, path };
    if (done.has(key(row))) continue;
    const child = spawn(server.command[0], server.command.slice(1), { stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    const port = await new Promise((resolve, reject) => {
      child.stdout.once("data", (data) => resolve(parseInt(data)));
      child.once("exit", (code) => reject(new Error(`${server.name} ended with ${code}`)));
    });
    const load = (time) => spawnSync(oha, ["-z", time, "-c", String(connections), "--no-tui", "--output-format", "json", `http://127.0.0.1:${port}${path}`], { encoding: "utf8", windowsHide: true });
    load("1s"); // Warm-up: Node.js and Bun make machine code of what runs often
    const result = load(`${seconds}s`);
    child.removeAllListeners("exit");
    child.kill();
    if (result.status !== 0) throw new Error(result.stderr);
    const found = JSON.parse(result.stdout);
    const failed = Object.entries(found.statusCodeDistribution).some(([code]) => code !== "200");
    if (failed) throw new Error(`${server.name} refused calls`);
    appendFileSync(out, JSON.stringify({ ...row, calls_a_second: found.summary.requestsPerSec, median_ms: found.latencyPercentiles.p50 * 1000, near_worst_ms: found.latencyPercentiles.p95 * 1000, p99_ms: found.latencyPercentiles.p99 * 1000 }) + "\n");
  }
}
