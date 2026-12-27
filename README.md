# CIN and LLPIN checker

Live page: https://parth-sharma-10.github.io/cin-checker/

A web page that checks Indian company numbers (CINs) and LLP numbers (LLPINs). Paste them one
on each line. For each line the page shows:

- **Valid**, **Check** (the format is correct but a value is unusual) or **Invalid**.
- The exact error, with the incorrect characters marked.
- Company or LLP, listed or unlisted, state, year and company type. An LLPIN has none of the
  last four.
- A suggested correction for mistakes such as the letter O in place of zero. You choose whether
  to use it.

You can filter the lines and download them as a CSV file. Your numbers stay in your browser.
The page sends them nowhere.

Valid means that the format is correct. It does not prove that the company or LLP exists.

## Run it

There is no build step and nothing to install. The page uses JavaScript modules, so open it
through a web server and not as a file:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Run the tests

You need Node.js. The tests were run with version 24.

```sh
npm test
```

The 35 tests cover the parser and the CSV text. They do not cover the page or its layout.

The page was also checked with Playwright scripts in Chrome and in WebKit (the engine of Safari),
on macOS: pasted text, long input, filters, "Use this", "Clear", the CSV file, the keyboard,
text at 200% and widths from 375px to 1440px. Those scripts are not in this repository.

## Files

| Path | Contents |
|---|---|
| `index.html`, `style.css` | The page |
| `js/app.js` | Reads the input and shows the results |
| `js/parser.js` | Checks a line. It knows nothing about the page |
| `js/data.js` | State codes, company types and rules |
| `test/parser.test.js` | Tests |
| `fonts/` | Geist and Geist Mono, with their licence |
| `SPEC.md` | The rules and messages |
| `RESEARCH.md` | Where each rule and code comes from, and how sure we are |

## Main decisions

| Decision | Reason |
|---|---|
| An unknown state or type code is Check, not Invalid | We found no complete official list. Rejecting a real company is worse than asking you to check. |
| A correction is never applied by itself | Changing a number without telling you could point at a different company. |
| No number with an unknown code is suggested | The suggestion would probably be wrong too. |
| Two numbers on one line are an error | So that no number is dropped without a message. |
| Each part of a CIN has its own colour and heading | You see which characters give each meaning without a click. |
| Geist Mono for the numbers | Its zero is easy to tell from the letter O. |
| No framework, build or backend | The task does not need them, and your numbers cannot leave the browser. |
| The rules are in `js/data.js` | A rule can change without a change to the logic. |

## Known limits

- The page checks format only. It does not look up any register.
- The state and type code lists may be incomplete. See `RESEARCH.md`.
- The state comes from the number. A company can move later.
- Industry codes are not explained, because we could not confirm which edition applies.
- A CIN and an LLPIN have no check digit that we know of, so a wrong digit can still look valid.
- A line with quotation marks, a list number such as `1.` or other text is Invalid. The page
  suggests the number, and you must accept each suggestion one at a time.
- A number that a PDF broke over two lines gives two Invalid lines.
- The page draws 200 results at a time. The counts and the CSV file cover every line.
- Not tested: Firefox, Edge, Windows, a real phone, a screen reader, or the CSV file in Excel.
  The Excel, PDF and WhatsApp cases used typed text that imitates them.
