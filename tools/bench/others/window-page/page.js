const HEIGHT = 28;

// Only the rows that can be seen are elements, as the other versions draw only those.
export function page(n) {
  const rows = Array.from({ length: 5000 }, (_, i) => `Row ${i + 1}, number ${((i + 1) * 7919 * n) % 10007}`);
  const section = document.createElement("section");
  const form = document.createElement("form");
  const input = document.createElement("input");
  input.placeholder = "New row";
  const button = document.createElement("button");
  button.textContent = "Add";
  form.append(input, button);
  const list = document.createElement("div");
  list.className = "rows";
  const space = document.createElement("div");
  list.append(space);
  section.append(form, list);

  function draw() {
    space.style.height = `${rows.length * HEIGHT}px`;
    const first = Math.floor(list.scrollTop / HEIGHT);
    const end = Math.min(rows.length, first + Math.ceil(list.clientHeight / HEIGHT) + 1);
    const seen = [];
    for (let i = first; i < end; i++) {
      const row = document.createElement("p");
      row.style.top = `${i * HEIGHT}px`;
      row.textContent = rows[i];
      seen.push(row);
    }
    space.replaceChildren(...seen);
  }
  list.addEventListener("scroll", draw, { passive: true });
  addEventListener("resize", draw);
  section.addEventListener("open", draw);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!input.value) return;
    rows.unshift(input.value);
    input.value = "";
    draw();
  });
  return section;
}
