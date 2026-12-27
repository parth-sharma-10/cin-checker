import {
  checkLine, checkText, describeCleanup, KIND_LABEL, STATUS_LABEL, toCsv,
} from "./parser.js";

const PAGE_SIZE = 200;
const EXAMPLE = [
  "L17110MH1973PLC019786",
  "U62013MH2023PTC411571",
  "aaa-1234",
  "U72200OR2008PTC010001",
  "L1711OMH1973PLC01978",
  "U62013XX2023PTC411571",
].join("\n");
const LABELS = {
  listing: "Listing", industry: "Industry code", state: "State",
  year: "Incorporated", type: "Company type", number: "Registration number",
};

const HINTS = {
  listing: "L is listed. U is unlisted.",
  industry: "5 digits for the kind of business",
  state: "2 letters for the state",
  year: "The year the company was registered",
  type: "3 letters, such as PTC for a private limited company",
  number: "6 digits that the Registrar allots",
};

const $ = (id) => document.getElementById(id);
const input = $("input");
let rows = [];
let shown = PAGE_SIZE;

// Every value goes in as text, never as HTML, because the input is not trusted.
function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

// Runs of correct and incorrect characters. "start" is the place of the text in the whole number.
function characters(text, marks, start) {
  const nodes = [];
  [...text].forEach((char, i) => {
    const tag = marks.has(start + i) ? "MARK" : "SPAN";
    if (nodes.at(-1)?.tagName !== tag) nodes.push(document.createElement(tag));
    nodes.at(-1).append(char);
  });
  return nodes;
}

// Every character of the number is in exactly one part, in order.
function codes(row) {
  const marks = new Set(row.marks);
  let start = 0;
  return row.parts.map((part) => {
    const from = start;
    start += [...part.text].length;
    return characters(part.text, marks, from);
  });
}

function wholeNumber(row) {
  if (row.kind !== "CIN") {
    return el("span", "number whole", ...characters(row.value, new Set(row.marks), 0));
  }
  return el("span", "number", ...codes(row).map((code, i) => {
    const node = el("span", "seg", ...code);
    node.dataset.part = row.parts[i].id;
    return node;
  }));
}

function partsList(row, hints = {}) {
  const list = el("dl", "parts");
  codes(row).forEach((chars, i) => {
    const part = row.parts[i];
    const code = el("dd", "code", ...(part.text ? chars : ["–"]));
    const item = el("div", part.level ?? "", el("dt", "", LABELS[part.id]), code);
    item.dataset.part = part.id;
    if (part.meaning && part.meaning !== part.text) item.append(el("dd", "meaning", part.meaning));
    if (hints[part.id]) item.append(el("dd", "hint", hints[part.id]));
    list.append(item);
  });
  return list;
}

function meanings(row) {
  const { listing, type, state, year } = row.fields;
  const word = (id, text) => {
    const node = el("span", "value", text);
    node.dataset.part = id;
    return node;
  };
  const what = [["listing", listing], ["type", type]];
  const where = [["state", state], ["year", year && `Incorporated ${year}`]];
  const words = (pairs) => pairs.filter(([, text]) => text).map(([id, text]) => word(id, text));
  const joined = (nodes) => nodes.flatMap((node, i) => (i === 0 ? [node] : [", ", node]));

  const node = el("div", "meanings",
    el("p", "", ...joined([el("b", "", KIND_LABEL[row.kind]), ...words(what)])));
  if (state || year) node.append(el("p", "", ...joined(words(where))));
  return node;
}

function suggestionFor(row) {
  const button = el("button", "", "Use this");
  button.type = "button";
  button.setAttribute("aria-label", `Use ${row.suggestion} on line ${row.line}`);
  button.addEventListener("click", () => {
    const place = [...$("results").children].indexOf(button.closest("#results > li"));
    const lines = input.value.split(/\r\n|\r|\n/);
    lines[row.line - 1] = row.suggestion;
    input.value = lines.join("\n");
    update();
    focusRow(Math.min(place, $("results").children.length - 1));
  });
  return el("p", "suggestion", "Did you mean ", el("code", "", row.suggestion), button);
}

function resultRow(row) {
  const item = el("li", row.status,
    el("span", "lineno", el("span", "word", "Line "), `${row.line}`),
    wholeNumber(row),
    el("span", "status", STATUS_LABEL[row.status]));
  if (row.kind) item.append(el("span", "kind", KIND_LABEL[row.kind]), meanings(row));
  if (row.kind === "CIN") item.append(partsList(row));

  const notes = row.messages.map((m) => el("li", m.level, m.text));
  if (row.cleaned.length > 0) notes.push(el("li", "note", describeCleanup(row.cleaned)));
  if (notes.length > 0) item.append(el("ul", "messages", ...notes));
  if (row.suggestion) item.append(suggestionFor(row));
  if (row.kind === "LLPIN") {
    item.append(el("p", "llp",
      "An LLPIN does not contain a listing status, state, year or company type."));
  }
  return item;
}

function render() {
  const filter = document.querySelector('input[name="filter"]:checked').value;
  const matching = filter === "all" ? rows : rows.filter((row) => row.status === filter);
  $("results").replaceChildren(...matching.slice(0, shown).map(resultRow));
  $("none").hidden = matching.length > 0;
  $("more").hidden = matching.length <= shown;
  $("more").textContent = `Show ${Math.min(PAGE_SIZE, matching.length - shown)} more`;
}

function focusRow(index) {
  const row = $("results").children[index];
  if (!row) {
    input.focus();
    return;
  }
  row.tabIndex = -1;
  row.focus({ preventScroll: true });
}

function update() {
  rows = checkText(input.value);
  const count = { all: rows.length, valid: 0, warning: 0, invalid: 0 };
  for (const row of rows) count[row.status]++;
  for (const node of document.querySelectorAll("[data-count]")) {
    node.textContent = count[node.dataset.count].toLocaleString("en-IN");
  }
  $("summary").textContent = rows.length === 0 ? "" : `${count.all} checked: ${count.valid} valid, `
    + `${count.warning} to check, ${count.invalid} invalid.`;
  $("output").hidden = rows.length === 0;
  $("guide").hidden = rows.length > 0;
  $("clear").hidden = input.value === "";
  $("example").hidden = input.value !== "";
  render();
}

function setInput(value) {
  input.value = value;
  document.querySelector('input[name="filter"][value="all"]').checked = true;
  shown = PAGE_SIZE;
  update();
}

let timer;
input.addEventListener("input", () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    shown = PAGE_SIZE;
    update();
  }, 150);
});
$("example").addEventListener("click", () => {
  setInput(EXAMPLE);
  input.focus();
});
$("clear").addEventListener("click", () => {
  setInput("");
  input.focus();
});
$("filters").addEventListener("change", () => {
  shown = PAGE_SIZE;
  render();
});
$("more").addEventListener("click", () => {
  const next = $("results").children.length;
  shown += PAGE_SIZE;
  render();
  focusRow(next);
});
$("csv").addEventListener("click", () => {
  // The BOM makes Excel read the file as UTF-8.
  const url = URL.createObjectURL(new Blob(["\ufeff", toCsv(rows)], { type: "text/csv" }));
  const link = el("a");
  link.href = url;
  link.download = "cin-check.csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

for (const [id, label] of Object.entries(LABELS)) {
  const heading = el("span", "", label);
  heading.dataset.part = id;
  $("columns").append(heading);
}
const sample = checkLine("L17110MH1973PLC019786");
$("anatomy").append(wholeNumber(sample), partsList(sample, HINTS));
update();
