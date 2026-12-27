import {
  CIN_PARTS, COMPANY_TYPES, LLPIN_PARTS, NEWER_STATE_CODE, PRIVATE_TYPES, RULES, STATES,
} from "./data.js";

// How many characters may be wrong, missing or extra before we stop calling it a CIN or LLPIN.
const MAX_CIN_EDITS = 9;
const MAX_LLPIN_EDITS = 2;
// One word of a line must be closer than that to count as a number of its own.
const MAX_WORD_EDITS = 4;

const CIN_SIZE = 21;
const LLPIN_SIZE = 8;
const CIN_SHAPE = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
const LLPIN_SHAPE = /^[A-Z]{3}-\d{4}$/;
// Position 14 is loose because our sources disagree about whether it is always Z.
const GSTIN_SHAPE = /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z0-9]{3}$/;
const PAN_SHAPE = /^[A-Z]{5}\d{4}[A-Z]$/;
const FCRN_SHAPE = /^F\d{5}$/;
const INVISIBLE = /\p{Cf}/gu;
const WIDE = /[\uff01-\uff5e]+/g;
const LONG_DASH = /[\u2010-\u2015\u2212]/g;
// Includes chat formatting, bullets and emoji, which often touch a pasted number.
const SEPARATORS = /[\s,;|.:/"'“”‘’()[\]{}<>*_~•·‣◦\p{Extended_Pictographic}\uFE0F]+/u;
const LABEL = /^\s*(?:CIN|LLPIN)(?:\s*(?:NO|NUMBER))?[\s.:#-]+(?=\S)/;
// Only matches when a whole GSTIN or PAN follows the label.
const TAX_LABEL = new RegExp("^(?:GST(?:IN)?(?:/UIN)?|PAN(?:CARD)?)(?:NO|NUMBER)?[.:#]*"
  + "(?=(?:\\d{2})?[A-Z]{5}\\d{4}[A-Z](?:[A-Z0-9]{3})?$)");

const NOT_RECOGNISED = "This is not a CIN or an LLPIN. A CIN has 21 characters, such as "
  + "L17110MH1973PLC019786. An LLPIN looks like AAA-1234.";

const LISTED_PRIVATE = "Listed companies are rarely private.";
const LISTED_OPC = "This number says listed, but one person companies are private. "
  + "We found none listed in MCA data.";

const OTHER_FORMATS = [
  [FCRN_SHAPE, "This looks like an FCRN, the number of a foreign company."],
  [GSTIN_SHAPE, "This has the format of a GSTIN, a GST number."],
  [PAN_SHAPE, "This has the format of a PAN, an income tax number."],
];

const lookup = (table, key) => (Object.hasOwn(table, key) ? table[key] : null);
const isFullNumber = (s) => CIN_SHAPE.test(s) || LLPIN_SHAPE.test(s);

function fits(char, kind) {
  if (kind === "digit") return char >= "0" && char <= "9";
  if (kind === "letter") return char >= "A" && char <= "Z";
  return kind.includes(char);
}

// Only an LLPIN has a hyphen of its own.
const withoutHyphens = (s) =>
  (s.includes("-") && identify([...s])?.kind !== "LLPIN" ? s.replaceAll("-", "") : s);

function clean(raw) {
  const cleaned = [];
  let value = raw;
  const step = (pattern, replacement, note) => {
    const next = value.replace(pattern, replacement);
    if (next !== value) cleaned.push(note);
    value = next;
  };
  step(INVISIBLE, "", "removed invisible characters");
  step(WIDE, (s) => s.normalize("NFKC"), "changed wide characters to standard ones");
  step(LONG_DASH, "-", "changed a long dash to a hyphen");
  step(/[a-z]+/g, (s) => s.toUpperCase(), "changed lowercase to capitals");
  if (!LLPIN_SHAPE.test(value.trim())) step(LABEL, "", "removed the label");
  const words = value.split(SEPARATORS).filter(Boolean).map(withoutHyphens);
  step(/\s+/g, "", "removed spaces");
  step(/^.*$/s, withoutHyphens, "removed hyphens");
  step(TAX_LABEL, "", "removed the label");
  return { value, words, cleaned };
}

// Finds the cheapest way to fit the characters to the expected layout, so that one missing
// character is reported in its own part and does not make every later part look wrong.
function align(chars, layout) {
  const slots = layout.flatMap((part, p) => Array(part.length).fill({ kind: part.kind, p }));
  if (chars.length === slots.length && chars.every((c, i) => fits(c, slots[i].kind))) {
    const parts = layout.map((part, p) => (
      { ...part, at: slots.flatMap((slot, i) => (slot.p === p ? [i] : [])) }));
    return { edits: 0, parts };
  }

  const cost = Array.from({ length: chars.length + 1 }, (_, i) =>
    Array.from({ length: slots.length + 1 }, (_, j) => (i === 0 ? j : i)));
  const swapCost = (i, j) => cost[i - 1][j - 1] + (fits(chars[i - 1], slots[j - 1].kind) ? 0 : 1);
  for (let i = 1; i <= chars.length; i++) {
    for (let j = 1; j <= slots.length; j++) {
      cost[i][j] = Math.min(swapCost(i, j), cost[i - 1][j] + 1, cost[i][j - 1] + 1);
    }
  }

  const parts = layout.map((part) => ({ ...part, at: [] }));
  let i = chars.length;
  let j = slots.length;
  while (i > 0) {
    if (j > 0 && cost[i][j] === swapCost(i, j)) {
      parts[slots[j - 1].p].at.unshift(i - 1);
      i--; j--;
    } else if (j > 0 && cost[i][j] === cost[i][j - 1] + 1) {
      j--;
    } else {
      const before = slots[Math.max(j - 1, 0)];
      const after = slots[Math.min(j, slots.length - 1)];
      parts[(fits(chars[i - 1], before.kind) ? before : after).p].at.unshift(i - 1);
      i--;
    }
  }
  return { edits: cost[chars.length][slots.length], parts };
}

function shapeErrors(part, chars) {
  const errors = [];
  const { name, length, kind, at } = part;
  if (at.length === 0) return [{ text: `${name} is missing.`, at }];
  if (at.length !== length) {
    const unit = at.length === 1 ? "character" : "characters";
    errors.push({ text: `${name} has ${at.length} ${unit}. It must have ${length}.`, at });
  }
  const wrong = at.filter((i) => !fits(chars[i], kind));
  if (wrong.length > 0) {
    const found = [...new Set(wrong.map((i) => chars[i]))].join(", ");
    // A Cyrillic М looks the same as a Latin M, so the plain message would look false.
    const foreign = wrong.some((i) => chars[i] > "~");
    const range = foreign ? { digit: " from 0 to 9", letter: " from A to Z" }[kind] : "";
    const text = kind === "digit" || kind === "letter"
      ? `${name} must have only ${kind}s${range}. Found ${found}`
      : `${name} must be ${[...kind].join(" or ")}, not ${found}`;
    errors.push({ text: `${text}${foreign ? " from another alphabet" : ""}.`, at: wrong });
  }
  return errors;
}

const yearInIndia = (now) =>
  Number(new Intl.DateTimeFormat("en", { timeZone: "Asia/Kolkata", year: "numeric" }).format(now));

// Each reader gets the text of a part that already has the correct shape.
const CIN_READERS = {
  listing: (text) => ({ meaning: text === "L" ? "Listed" : "Unlisted" }),
  industry: (text) => (text === "00000"
    ? { level: RULES.noIndustry, text: "Industry code 00000 names no industry." }
    : {}),
  state: (text) => {
    const meaning = lookup(STATES, text);
    if (!meaning) {
      return { level: RULES.unknownState, text: `State code ${text} is not one that we know.` };
    }
    const newer = lookup(NEWER_STATE_CODE, text);
    if (!newer) return { meaning };
    return {
      meaning,
      level: RULES.oldState,
      text: `${text} is the earlier code for ${meaning}. Newer numbers use ${newer}.`,
    };
  },
  year: (text, now) => {
    if (Number(text) > yearInIndia(now)) {
      return { level: RULES.futureYear, text: `Year ${text} is in the future.` };
    }
    if (Number(text) < RULES.earliestYear) {
      return { meaning: text, level: "warning", text: `Year ${text} is unusually early.` };
    }
    return { meaning: text };
  },
  type: (text) => {
    const meaning = lookup(COMPANY_TYPES, text);
    if (meaning) return { meaning };
    return { level: RULES.unknownType, text: `Company type code ${text} is not one that we know.` };
  },
  number: (text) => (text === "000000"
    ? { level: "warning", text: "Registration number 000000 is unusual." }
    : {}),
};

const LLPIN_READERS = {
  series: (text) => (text.startsWith("A")
    ? {}
    : { level: "warning", text: "MCA data has only LLPINs that start with A." }),
  hyphen: () => ({}),
  number: (text) => (text === "0000"
    ? { level: "warning", text: "Running number 0000 is unusual." }
    : {}),
};

function read(kind, value, parts, now) {
  const chars = [...value];
  const readers = kind === "CIN" ? CIN_READERS : LLPIN_READERS;
  const expected = kind === "CIN" ? CIN_SIZE : LLPIN_SIZE;
  const messages = [];
  const marks = new Set();
  const fields = {};

  if (chars.length !== expected) {
    const rule = kind === "CIN" ? "A CIN has 21." : "An LLPIN has 8, with the hyphen.";
    messages.push({ level: "error", text: `This has ${chars.length} characters. ${rule}` });
  }
  const shown = parts.map((part) => {
    const text = part.at.map((i) => chars[i]).join("");
    const errors = shapeErrors(part, chars);
    for (const error of errors) {
      messages.push({ level: "error", text: error.text });
      error.at.forEach((i) => marks.add(i));
    }
    if (errors.length > 0) return { id: part.id, text, meaning: null, level: "error" };

    const result = readers[part.id](text, now);
    if (result.level) messages.push({ level: result.level, text: result.text });
    if (result.level === "error" || result.level === "warning") {
      part.at.forEach((i) => marks.add(i));
    }
    if (result.meaning) fields[part.id] = result.meaning;
    return { id: part.id, text, meaning: result.meaning ?? null, level: result.level ?? null };
  });

  const typeCode = shown.find((part) => part.id === "type")?.text;
  if (fields.listing === "Listed" && PRIVATE_TYPES.includes(typeCode)) {
    messages.push({ level: "warning", text: typeCode === "OPC" ? LISTED_OPC : LISTED_PRIVATE });
  }
  return { kind, parts: shown, fields, messages, marks: [...marks].sort((a, b) => a - b) };
}

function statusOf(messages) {
  if (messages.some((m) => m.level === "error")) return "invalid";
  if (messages.some((m) => m.level === "warning")) return "warning";
  return "valid";
}

// A suggestion must be correct as far as we can tell, so a code we do not know rules it out.
function isSafeToSuggest(value, now) {
  const { status, kind, fields } = checkLine(value, now);
  return status !== "invalid" && (kind === "LLPIN" || Boolean(fields.state && fields.type));
}

// Swaps O/0 and I/1 where the position needs the other kind, and repairs the LLPIN hyphen.
function suggest(kind, chars, parts, now) {
  const swapped = parts.map((part) => part.at.map((i) => {
    if (part.kind === "digit") return { O: "0", I: "1" }[chars[i]] ?? chars[i];
    if (part.kind === "letter") return { 0: "O", 1: "I" }[chars[i]] ?? chars[i];
    return chars[i];
  }).join(""));
  const value = kind === "CIN" ? swapped.join("") : `${swapped[0]}-${swapped[2]}`;
  if (value === chars.join("") || !isFullNumber(value)) return null;
  return isSafeToSuggest(value, now) ? value : null;
}

function identify(chars, maxCinEdits = MAX_CIN_EDITS) {
  const attempt = (kind, layout, size, limit) => {
    if (Math.abs(chars.length - size) > limit) return null;
    const { edits, parts } = align(chars, layout);
    return edits <= limit ? { kind, parts } : null;
  };
  return attempt("LLPIN", LLPIN_PARTS, LLPIN_SIZE, MAX_LLPIN_EDITS)
    ?? (chars.some((char) => fits(char, "letter"))
      ? attempt("CIN", CIN_PARTS, CIN_SIZE, maxCinEdits)
      : null);
}

// Null when the whole line can be read as one number.
function mixedLine(value, words, now) {
  if (isFullNumber(value)) return null;
  const numbers = words.filter((word) => identify([...word], MAX_WORD_EDITS));
  if (numbers.length > 1) {
    return { text: "This line has more than one number. Put each number on its own line." };
  }
  if (numbers.length === 1 && isFullNumber(numbers[0])) {
    return {
      text: "This line has other text beside the number.",
      suggestion: isSafeToSuggest(numbers[0], now) ? numbers[0] : null,
    };
  }
  return null;
}

const unrecognised = (value, cleaned, text, suggestion = null) => ({
  value, cleaned, suggestion,
  kind: null, parts: [], fields: {}, marks: [],
  messages: [{ level: "error", text }],
  status: "invalid",
});

export function checkLine(raw, now = new Date()) {
  const { value, words, cleaned } = clean(raw);
  const mixed = mixedLine(value, words, now);
  if (mixed) return unrecognised(raw.trim(), [], mixed.text, mixed.suggestion);
  const other = OTHER_FORMATS.find(([shape]) => shape.test(value));
  if (other) return unrecognised(value, cleaned, `${other[1]} It is not a CIN or an LLPIN.`);
  const chars = [...value];
  const match = identify(chars);
  if (!match) return unrecognised(raw.trim(), [], NOT_RECOGNISED);

  const { kind, parts } = match;
  const result = read(kind, value, parts, now);
  const status = statusOf(result.messages);
  const suggestion = status === "invalid" ? suggest(kind, chars, parts, now) : null;
  return { value, cleaned, suggestion, ...result, status };
}

export function checkText(text, now = new Date()) {
  const firstLine = new Map();
  const rows = [];
  text.split(/\r\n|\r|\n/).forEach((raw, index) => {
    if (raw.replace(INVISIBLE, "").trim() === "") return;
    const row = { line: index + 1, raw, ...checkLine(raw, now) };
    if (row.kind) {
      const first = firstLine.get(row.value);
      if (first) {
        row.messages.push({ level: RULES.duplicate, text: `Same as line ${first}.` });
        row.status = statusOf(row.messages);
      } else {
        firstLine.set(row.value, row.line);
      }
    }
    rows.push(row);
  });
  return rows;
}

export const STATUS_LABEL = { valid: "Valid", warning: "Check", invalid: "Invalid" };
export const KIND_LABEL = { CIN: "Company", LLPIN: "LLP" };

export function describeCleanup(cleaned) {
  return cleaned.length === 0 ? "" : `We ${new Intl.ListFormat("en-GB").format(cleaned)}.`;
}

export function toCsv(rows) {
  const cell = (value) => {
    const text = String(value ?? "");
    // A leading ' stops Excel and Sheets from running pasted text as a formula.
    const safe = /^\s*[=+\-@＝＋－＠]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const head = ["Line", "Input", "Number checked", "Result", "Company or LLP",
    "Listed or unlisted", "State", "Year of incorporation", "Company type", "Messages",
    "Suggested correction"];
  const none = "Not in an LLPIN";
  const body = rows.map((r) => {
    const { listing, state, year, type } = r.kind === "LLPIN"
      ? { listing: none, state: none, year: none, type: "LLP" }
      : r.fields;
    const messages = [...r.messages.map((m) => m.text), describeCleanup(r.cleaned)];
    return [r.line, r.raw, r.kind && r.value, STATUS_LABEL[r.status], KIND_LABEL[r.kind],
      listing, state, year, type, messages.filter(Boolean).join(" "), r.suggestion];
  });
  return [head, ...body].map((cells) => cells.map(cell).join(",")).join("\r\n") + "\r\n";
}
