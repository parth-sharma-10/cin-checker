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

function markedNumber(row) {
  const node = el("span", "number");
  const marks = new Set(row.marks);
  if (marks.size === 0) {
    node.append(row.value);
    return node;
  }
  let run = null;
  [...row.value].forEach((char, i) => {
    const tag = marks.has(i) ? "MARK" : "SPAN";
    if (run?.tagName !== tag) {
      run = document.createElement(tag);
      node.append(run);
    }
    run.append(char);
  });
  return node;
}

function partsList(parts) {
  const list = el("dl", "parts");
  for (const part of parts) {
    const code = el("dd", "code", part.text || "–");
    const item = el("div", part.level ?? "", el("dt", "", LABELS[part.id]), code);
    if (part.meaning && part.meaning !== part.text) item.append(el("dd", "meaning", part.meaning));
    list.append(item);
  }
  return list;
}

// Phones show these two lines instead of the parts, because the number already shows the codes.
function meanings(row) {
  const { listing, type, state, year } = row.fields;
  const what = [listing, type].filter(Boolean).map((text) => `, ${text}`);
  const where = [state, year && `Incorporated ${year}`].filter(Boolean).join(", ");
  const node = el("div", "meanings", el("p", "", el("b", "", KIND_LABEL[row.kind]), ...what));
  if (where) node.append(el("p", "", where));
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
  const head = el("div", "head", el("span", "lineno", el("span", "word", "Line "), `${row.line}`),
    markedNumber(row), el("span", "status", STATUS_LABEL[row.status]));
  if (row.kind) head.append(el("span", "kind", KIND_LABEL[row.kind]));

  const item = el("li", row.status, head);
  if (row.kind) item.append(meanings(row));
  const notes = row.messages.map((m) => el("li", m.level, m.text));
  if (row.cleaned.length > 0) notes.push(el("li", "note", describeCleanup(row.cleaned)));
  if (notes.length > 0) item.append(el("ul", "messages", ...notes));
  if (row.suggestion) item.append(suggestionFor(row));
  if (row.kind === "CIN") item.append(partsList(row.parts));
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

$("anatomy").append(partsList(checkLine("L17110MH1973PLC019786").parts));
update();
