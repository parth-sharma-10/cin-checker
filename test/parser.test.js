import test from "node:test";
import assert from "node:assert/strict";
import { checkLine, checkText, toCsv } from "../js/parser.js";

const NOW = new Date("2026-12-27T12:00:00+05:30");
const check = (line) => checkLine(line, NOW);
const texts = (r, level) => r.messages.filter((m) => m.level === level).map((m) => m.text);
const errors = (line) => texts(check(line), "error");
const warnings = (line) => texts(check(line), "warning");
const marked = (r) => r.marks.map((i) => r.value[i]).join("");

test("reads the three reference numbers", () => {
  const a = check("L17110MH1973PLC019786");
  assert.equal(a.status, "valid");
  assert.deepEqual(
    [a.kind, a.fields.listing, a.fields.state, a.fields.year, a.fields.type],
    ["CIN", "Listed", "Maharashtra", "1973", "Public limited company"],
  );
  const b = check("U62013MH2023PTC411571");
  assert.deepEqual(
    [b.status, b.fields.listing, b.fields.type],
    ["valid", "Unlisted", "Private limited company"],
  );
  const c = check("AAA-1234");
  assert.deepEqual([c.status, c.kind, c.fields], ["valid", "LLPIN", {}]);
});

test("real numbers from MCA data are not invalid", () => {
  for (const n of [
    "U72200DC2008PLC469982", "U51909CT2010PTC020847", "U51109WB1883GAP000462",
    "U91900KL1896GAT001524", "U74999SK2016PTC013232", "U62099ME2026OPC473856",
    "U99999MH1872PLC000008", "U91990TZ1889NPL000136", "AAA-0001", "ADA-3801",
  ]) assert.equal(check(n).status, "valid", n);
  for (const n of ["L24210MH1992PTC066114", "L00000CH1983PLC031318"]) {
    assert.equal(check(n).status, "warning", n);
  }
});

test("cleans case, spaces, dashes and labels, and says so", () => {
  for (const n of [
    "l17110mh1973plc019786", "  L17110 MH 1973\tPLC 019786 ", "\u200bL17110MH1973PLC019786\u00a0",
    "CIN: L17110MH1973PLC019786", "CIN No. L17110MH1973PLC019786", "cin-L17110MH1973PLC019786",
  ]) {
    const r = check(n);
    assert.equal(r.value, "L17110MH1973PLC019786", n);
    assert.equal(r.status, "valid", n);
    assert.ok(r.cleaned.length > 0, n);
  }
  assert.equal(check("aaa–1234").value, "AAA-1234");
  assert.deepEqual(check("L17110MH1973PLC019786").cleaned, []);
});

test("removes hyphens from a CIN and says so", () => {
  for (const [line, cleaned] of Object.entries({
    "L17110-MH-1973-PLC-019786": ["removed hyphens"],
    "L17110MH1973PLC-019786": ["removed hyphens"],
    "L17110 - MH - 1973 - PLC - 019786": ["removed spaces", "removed hyphens"],
    "L17110 MH-1973 PLC-019786": ["removed spaces", "removed hyphens"],
    "L17110\u2013MH\u20131973\u2013PLC\u2013019786": [
      "changed a long dash to a hyphen", "removed hyphens"],
  })) {
    const r = check(line);
    assert.deepEqual([r.value, r.status, r.messages, r.cleaned],
      ["L17110MH1973PLC019786", "valid", [], cleaned], line);
  }
});

test("a malformed CIN with hyphens reports only its real errors", () => {
  assert.deepEqual(errors("L17110-MH-1973-PLC-01978"), [
    "This has 20 characters. A CIN has 21.",
    "Registration number has 5 characters. It must have 6.",
  ]);
});

test("finds a CIN with hyphens beside other text", () => {
  const r = check("Bombay Dyeing, L17110-MH-1973-PLC-019786");
  assert.deepEqual(texts(r, "error"), ["This line has other text beside the number."]);
  assert.equal(r.suggestion, "L17110MH1973PLC019786");
});

test("keeps the hyphen of an LLPIN", () => {
  for (const line of ["AAA-1234", "AAA - 1234", "aaa\u20131234"]) {
    const r = check(line);
    assert.deepEqual([r.kind, r.value, r.status], ["LLPIN", "AAA-1234", "valid"], line);
    assert.ok(!r.cleaned.includes("removed hyphens"), line);
  }
  assert.equal(check("AAA1234").suggestion, "AAA-1234");
  assert.equal(check("AAA--1234").value, "AAA--1234");
});

test("never suggests a number with an unknown state code", () => {
  const r = check("L17110M11973PLC019786");
  assert.equal(r.status, "invalid");
  assert.equal(r.suggestion, null);
});

test("never suggests a number with an unknown type code", () => {
  assert.equal(check("U62013MH2023P1C411571").suggestion, null);
});

test("never suggests an unknown code found beside other text", () => {
  assert.equal(check("Acme, U62013XX2023PTC411571").suggestion, null);
});

test("names the GSTIN format", () => {
  for (const line of ["27AAACR5055K1Z5", "27aaacr5055k1z5", " 27 AAACR5055K 1Z5 "]) {
    const r = check(line);
    assert.deepEqual([r.status, r.kind, r.suggestion], ["invalid", null, null], line);
    assert.deepEqual(texts(r, "error"), [
      "This has the format of a GSTIN, a GST number. It is not a CIN or an LLPIN."], line);
  }
});

test("names the PAN format", () => {
  for (const line of ["AAACR5055K", "aaacr5055k", "AAACR 5055 K"]) {
    const r = check(line);
    assert.deepEqual([r.status, r.kind, r.suggestion], ["invalid", null, null], line);
    assert.deepEqual(texts(r, "error"), [
      "This has the format of a PAN, an income tax number. It is not a CIN or an LLPIN."], line);
  }
});

test("names the GSTIN or PAN format behind a label", () => {
  for (const [line, value, name] of [
    ["PAN: AAACR5055K", "AAACR5055K", "a PAN, an income tax number"],
    ["PAN No. AAACR5055K", "AAACR5055K", "a PAN, an income tax number"],
    ["pan card number - aaacr 5055 k", "AAACR5055K", "a PAN, an income tax number"],
    ["GSTIN 27AAACR5055K1Z5", "27AAACR5055K1Z5", "a GSTIN, a GST number"],
    ["GST No: 27AAACR5055K1Z5", "27AAACR5055K1Z5", "a GSTIN, a GST number"],
    ["GSTIN/UIN: 27AAACR5055K1Z5", "27AAACR5055K1Z5", "a GSTIN, a GST number"],
  ]) {
    const r = check(line);
    assert.deepEqual([r.status, r.kind, r.value], ["invalid", null, value], line);
    assert.deepEqual(errors(line), [
      `This has the format of ${name}. It is not a CIN or an LLPIN.`], line);
    assert.ok(r.cleaned.includes("removed the label"), line);
  }
});

test("a PAN label does not hide a CIN or an incomplete PAN", () => {
  assert.equal(check("PAN: L17110MH1973PLC019786").suggestion, "L17110MH1973PLC019786");
  assert.match(errors("PAN: AAACR5055")[0], /^This is not a CIN or an LLPIN/);
  assert.match(errors("PANPK1234F")[0], /^This has the format of a PAN/);
});

test("a listed one person company has its own message", () => {
  const r = check("L17110MH1973OPC019786");
  assert.equal(r.status, "warning");
  assert.deepEqual(r.messages, [{ level: "warning", text: "This number says listed, but one person "
    + "companies are private. We found none listed in MCA data." }]);
  const older = check("U17110MH1990OPC019786");
  assert.deepEqual([older.status, older.messages], ["valid", []]);
});

test("names the part with a missing or extra character", () => {
  assert.deepEqual(errors("L17110MH1973PLC01978"), [
    "This has 20 characters. A CIN has 21.",
    "Registration number has 5 characters. It must have 6.",
  ]);
  assert.deepEqual(errors("L1711MH1973PLC019786"), [
    "This has 20 characters. A CIN has 21.",
    "Industry code has 4 characters. It must have 5.",
  ]);
  assert.deepEqual(errors("L171100MH1973PLC019786"), [
    "This has 22 characters. A CIN has 21.",
    "Industry code has 6 characters. It must have 5.",
  ]);
  assert.ok(errors("L171101973PLC019786").includes("State code is missing."));
  assert.ok(errors("17110MH1973PLC019786").includes("Listing status is missing."));
});

test("reports every error and marks the wrong characters", () => {
  const r = check("X1711OM11973P1C01978Z");
  assert.deepEqual(texts(r, "error"), [
    "Listing status must be L or U, not X.",
    "Industry code must have only digits. Found O.",
    "State code must have only letters. Found 1.",
    "Company type code must have only letters. Found 1.",
    "Registration number must have only digits. Found Z.",
  ]);
  assert.equal(marked(r), "XO11Z");
});

test("suggests O/0 and I/1 fixes but does not apply them", () => {
  const r = check("L1711OMH1973PLCO19786");
  assert.equal(r.status, "invalid");
  assert.equal(r.value, "L1711OMH1973PLCO19786");
  assert.equal(r.suggestion, "L17110MH1973PLC019786");
  assert.equal(check("U620I3MH2023PTC411571").suggestion, "U62013MH2023PTC411571");
  assert.equal(check("U62013MH20230PC411571").suggestion, "U62013MH2023OPC411571");
  assert.equal(check("AAA-I234").suggestion, "AAA-1234");
  assert.equal(check("AAA1234").suggestion, "AAA-1234");
  assert.equal(check("X17110MH1973PLC019786").suggestion, null);
});

test("unusual values give a warning, not an error", () => {
  assert.deepEqual(warnings("U62013XX2023PTC411571"), ["State code XX is not one that we know."]);
  assert.deepEqual(warnings("U62013MH2023ABC411571"), [
    "Company type code ABC is not one that we know.",
  ]);
  assert.deepEqual(warnings("U62013MH1700PTC411571"), ["Year 1700 is unusually early."]);
  assert.deepEqual(warnings("U62013MH1850PTC411571"), []);
  assert.deepEqual(warnings("U62013MH2023PTC000000"), ["Registration number 000000 is unusual."]);
  assert.equal(check("ZZZ-1234").status, "warning");
  assert.equal(check("AAA-0000").status, "warning");
});

test("object property names are not codes", () => {
  assert.equal(check("constructor").status, "invalid");
  assert.equal(check("__proto__").status, "invalid");
});

test("year limit uses the date in India", () => {
  assert.deepEqual(errors("U62013MH2031PTC411571"), ["Year 2031 is in the future."]);
  assert.equal(check("U62013MH2026PTC411571").status, "valid");
  const newYearInIndia = new Date("2026-12-31T19:00:00Z");
  assert.equal(checkLine("U62013MH2027PTC411571", newYearInIndia).status, "valid");
});

test("old state codes stay valid with a note", () => {
  const r = check("U72200OR2008PTC010001");
  assert.equal(r.status, "valid");
  assert.equal(r.fields.state, "Odisha");
  assert.deepEqual(texts(r, "note"), ["OR is the earlier code for Odisha. Newer numbers use OD."]);
});

test("LLPIN errors", () => {
  assert.deepEqual(errors("AAA1234"), [
    "This has 7 characters. An LLPIN has 8, with the hyphen.",
    "Hyphen is missing.",
  ]);
  assert.deepEqual(errors("AAA-123"), [
    "This has 7 characters. An LLPIN has 8, with the hyphen.",
    "Running number has 3 characters. It must have 4.",
  ]);
  assert.deepEqual(errors("A1A-12B4"), [
    "Series must have only letters. Found 1.",
    "Running number must have only digits. Found B.",
  ]);
});

test("things that are neither", () => {
  assert.match(errors("F00003")[0], /FCRN/);
  for (const n of ["hello", "Reliance Industries Limited", "12345", "-", "कंपनी", "<b>x</b>",
    "L".repeat(5000)]) {
    assert.match(errors(n)[0], /^This is not a CIN or an LLPIN/, n.slice(0, 40));
    assert.equal(check(n).kind, null);
  }
  for (const n of ["AAA-1234 AAB-1234", "L17110MH1973PLC019786, U62013MH2023PTC411571"]) {
    assert.deepEqual(errors(n), [
      "This line has more than one number. Put each number on its own line.",
    ]);
  }
});

test("finds a number that sits beside other text", () => {
  for (const n of ["1. L17110MH1973PLC019786", "Bombay Dyeing, L17110MH1973PLC019786"]) {
    assert.deepEqual(errors(n), ["This line has other text beside the number."]);
    assert.equal(check(n).suggestion, "L17110MH1973PLC019786");
  }
});

test("two numbers on a line are never merged or dropped, even when one is malformed", () => {
  for (const n of ["AAA-1234 L1711OMH1973PLC019786", "AAA1234 AAB1234", "AAA-1234/AAB-1234",
    "L1711OMH1973PLC019786;U62O13MH2023PTC411571"]) {
    assert.deepEqual(errors(n), [
      "This line has more than one number. Put each number on its own line.",
    ], n);
    assert.equal(check(n).suggestion, null, n);
  }
  assert.equal(check("L17110MH1973 PLC019786").status, "valid");
  assert.equal(check("L17110MH1973 PLC01978").kind, "CIN");
});

test("finds a number inside punctuation", () => {
  for (const n of ['"L17110MH1973PLC019786"', "(L17110MH1973PLC019786)", "L17110MH1973PLC019786.",
    "1.L17110MH1973PLC019786", "\u201cL17110MH1973PLC019786\u201d"]) {
    assert.deepEqual(errors(n), ["This line has other text beside the number."], n);
    assert.equal(check(n).suggestion, "L17110MH1973PLC019786", n);
  }
});

test("names each cleanup", () => {
  const cases = {
    "AAA-1234 ": ["removed spaces"],
    "aaa\u20131234": ["changed a long dash to a hyphen", "changed lowercase to capitals"],
    "\u200b CIN: AAA-1234": ["removed invisible characters", "removed the label"],
    "\u2068AAA-1234\u2069": ["removed invisible characters"],
    "\uff21\uff21\uff21-1234": ["changed wide characters to standard ones"],
  };
  for (const [line, cleaned] of Object.entries(cases)) {
    assert.deepEqual([check(line).value, check(line).cleaned], ["AAA-1234", cleaned], line);
  }
});

test("explains a look-alike character from another alphabet", () => {
  assert.deepEqual(errors("L17110\u041c\u041d1973PLC019786"), [
    "State code must have only letters from A to Z. Found \u041c, \u041d from another alphabet.",
  ]);
});

test("other long numbers are not called a CIN", () => {
  for (const n of ["1234 5678 9012", "123456789012345678"]) assert.equal(check(n).kind, null, n);
});

test("every state and type that needs care", () => {
  const state = (code) => check(`U62013${code}2015PTC411571`);
  for (const [code, name] of Object.entries({
    CT: "Chhattisgarh", TS: "Telangana", TG: "Telangana", UT: "Uttarakhand", OD: "Odisha",
    AP: "Andhra Pradesh", LD: "Lakshadweep", LH: "Ladakh", PN: "Maharashtra", TZ: "Tamil Nadu",
  })) {
    assert.equal(state(code).fields.state, name);
    assert.deepEqual(state(code).messages, [], code);
  }
  assert.deepEqual(texts(state("UR"), "note"), [
    "UR is the earlier code for Uttarakhand. Newer numbers use UT."]);
  assert.equal(state("LA").status, "warning");
  for (const type of ["PTC", "FTC", "GAT", "ULT"]) {
    assert.deepEqual(warnings(`L62013MH2015${type}411571`), [
      "Listed companies are rarely private."]);
  }
  assert.deepEqual(warnings("U00000MH2015PTC411571"), ["Industry code 00000 names no industry."]);
});

test("text: blank lines, line numbers, duplicates, line endings", () => {
  const rows = checkText("AAA-1234\r\n\n  \nL17110MH1973PLC019786\raaa-1234\nhello\nhello", NOW);
  assert.deepEqual(rows.map((r) => r.line), [1, 4, 5, 6, 7]);
  assert.deepEqual(texts(rows[2], "note"), ["Same as line 1."]);
  assert.equal(rows[2].status, "valid");
  assert.deepEqual(checkText(" \n\n", NOW), []);
});

test("CSV quotes text and stops spreadsheet formulas", () => {
  const csv = toCsv(checkText('=1+1,"x"\n cin: aaa-1234', NOW));
  const [head, first, second] = csv.trim().split("\r\n");
  assert.match(head, /^"Line","Input","Number checked","Result"/);
  assert.ok(first.includes(`"'=1+1,""x"""`));
  const none = '"Not in an LLPIN"';
  assert.ok(second.startsWith(
    `"2"," cin: aaa-1234","AAA-1234","Valid","LLP",${none},${none},${none},"LLP",`), second);
  assert.match(second, /We changed lowercase to capitals and removed the label\./);
  const [, company] = toCsv(checkText("L17110MH1973PLC019786", NOW)).split("\r\n");
  assert.ok(company.includes('"Listed","Maharashtra","1973","Public limited company"'));
  for (const start of ["=", "+", "-", "@", " =", "\uff1d"]) {
    assert.ok(toCsv(checkText(`${start}1+1`, NOW)).includes(`"'${start}1+1"`), start);
  }
});

test("5,000 lines take less than three seconds", () => {
  const text = "L1711OMH1973PLCO19786\nU62013MH2023PTC411571\n".repeat(2500);
  const start = performance.now();
  assert.equal(checkText(text, NOW).length, 5000);
  assert.ok(performance.now() - start < 3000);
});

test("finds a number inside chat formatting, or touching a bullet or an emoji", () => {
  const n = "L17110MH1973PLC019786";
  for (const line of [`*${n}*`, `_${n}_`, `~${n}~`, `\u2022${n}`, `\u00b7${n}`, `\u25e6${n}`,
    `\u2705${n}`, `${n}\u2714\ufe0f`]) {
    assert.deepEqual(errors(line), ["This line has other text beside the number."], line);
    assert.equal(check(line).suggestion, n, line);
  }
});
