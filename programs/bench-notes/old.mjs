// bun old.mjs <server.ts of the old notes app> <folder>: serves the same folder as bench_notes does, with the old app unchanged:
// its own port and the files beside it stay untouched.
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const [app, folder] = process.argv.slice(2);
const { createHandler } = await import(pathToFileURL(app).href);
const roots = await Bun.file(join(folder, "roots.json")).json();
const fetch = createHandler(roots, join(folder, "pins.json"), join(folder, "state"));
const server = Bun.serve({ hostname: "127.0.0.1", port: 0, development: false, fetch });
const ready = join(folder, "address.txt");
writeFileSync(`${ready}.new`, `http://127.0.0.1:${server.port}`);
renameSync(`${ready}.new`, ready);
