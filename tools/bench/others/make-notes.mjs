// The notes that both notes programs get, always the same ones: 500 small notes and one of a megabyte.
// bun make-notes.mjs <folder>           writes them, with the roots.json that both programs read
// bun make-notes.mjs <folder> reviewed  asks the program that serves the folder to remember a review of each note
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [folder, step] = process.argv.slice(2);
const words = ["one ", "note ", "text ", "một ", "- [ ] ", "\n", "## ", "chữ ", "123 "];
let seed = 1;
function text(length) {
  let made = "";
  while (made.length < length) {
    seed = (seed * 48271) % 2147483647;
    made += words[seed % words.length];
  }
  return made;
}
const notes = Array.from({ length: 500 }, (_, i) => ({ name: `note ${i}.md`, text: text(1000 + (i % 10) * 800) }));

if (!step) {
  mkdirSync(join(folder, "docs"), { recursive: true });
  for (const note of notes) writeFileSync(join(folder, "docs", note.name), note.text);
  writeFileSync(join(folder, "docs", "large.md"), text(900_000));
  writeFileSync(join(folder, "roots.json"), JSON.stringify({ docs: join(folder, "docs") }));
} else {
  const base = readFileSync(join(folder, "address.txt"), "utf8");
  for (const [i, note] of notes.entries()) {
    // Every second note has changed since its review
    const body = JSON.stringify({ marks: [], reviewed: i % 2 ? note.text : `${note.text}old` });
    const address = encodeURIComponent(`/docs/${encodeURIComponent(note.name)}`);
    const answer = await fetch(`${base}/api/state?kind=note&note=${address}`, { method: "PUT", headers: { "If-None-Match": "*" }, body });
    if (!answer.ok) throw new Error(`${note.name}: ${answer.status}`);
  }
}
