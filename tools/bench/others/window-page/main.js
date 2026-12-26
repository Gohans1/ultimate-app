// How many pages there are, and whether each is loaded only when it is first opened: index.html?pages=10&lazy
const asked = new URLSearchParams(location.search);
const pages = Number(asked.get("pages") ?? 1);
const main = document.querySelector("main");
const nav = document.querySelector("nav");
const made = new Map();

// Its own copy of the code for each page, as if each were a different one
async function make(n) {
  const { page } = await import(`./page.js?n=${n}`);
  const section = page(n);
  section.hidden = true;
  main.append(section);
  made.set(n, section);
}

async function open(n) {
  if (!made.has(n)) await make(n);
  for (const [key, section] of made) section.hidden = key !== n;
  made.get(n).dispatchEvent(new Event("open"));
}

if (pages > 1) {
  for (let n = 1; n <= pages; n++) {
    const button = document.createElement("button");
    button.textContent = `Page ${n}`;
    button.onclick = () => open(n);
    nav.append(button);
  }
}
if (!asked.has("lazy")) for (let n = 1; n <= pages; n++) await make(n);
await open(1);
