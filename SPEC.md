# CIN checker: specification

## Decided by Parth

1. Invalid means that the number breaks the format. A warning means that the format is
   correct but a value is unusual. The page labels these lines **Check**.
2. Show every error in a line. Mark the incorrect characters.
3. Accept lowercase letters and extra spaces. Say what the page changed.
4. Suggest a correction for O/0 and I/1. Never apply it automatically.
5. An LLPIN has no state, year or listing status. Say so.
6. Say that a valid format does not prove that the company exists.
7. Remove hyphens from a CIN and say so. An LLPIN keeps its hyphen.
8. Never suggest a number that has an unknown state or type code.
9. When a line has the format of a GSTIN or a PAN, name that format, also when the number has a
   label such as `PAN:`.
10. A listed one person company is Check and has its own message. An unlisted one person company
    with a year before 2014 is Valid without a message, because MCA data has such numbers.
11. On a phone, each result is compact: the number and status, then two lines of meaning.

Parth accepted these seven defaults on 27 December 2026. To change one, edit `RULES` at the top
of `js/data.js`. No other file changes.

| # | Case | Decision | Reason | Setting |
|---|---|---|---|---|
| 12 | Unknown state code | Warning | MCA started 5 new codes in 2026 and publishes no list we could open. If we reject a real company, that is worse than asking the user to check. | `unknownState` |
| 13 | Unknown company type code | Warning | Same reason. | `unknownType` |
| 14 | Old state code (OR, UR) | Valid, with a note | These numbers are still in MCA data. TG and TS are both valid without a note, because our sources disagree about which one is current. | `oldState` |
| 15 | Duplicate line | Valid, with a note: "Same as line 3." Each line stays in the results. | The output has one row for each input line. | `duplicate` |
| 16 | Future year | Invalid | A company cannot be incorporated in the future. "Now" is the date in India. | `futureYear` |
| 17 | Earliest year | Warning before 1850 | The oldest listed company in MCA data is from 1863. | `earliestYear` |
| 18 | Unknown industry code | Only `00000` gives a warning. The page shows other codes without a meaning. | We could not confirm which NIC edition applies to which year. | `noIndustry` |

`"error"` makes the line Invalid. `"warning"` makes it Check. `"note"` leaves it Valid.

## Input

- One number on each line. Blank lines give no result, but line numbers still count them.
- Cleanup, always reported: spaces, invisible characters, wide (East Asian) characters,
  lowercase, long dashes, hyphens in a CIN, and a label such as `CIN:` at the start. A GSTIN or
  PAN label is removed only when a full GSTIN or PAN follows it.
- A line is not a CIN if more than 9 characters are wrong, missing or extra. It is not an LLPIN
  if more than 2 are. A line without letters is never a CIN.
- A line has more than one number if two of its words are each close to a number (at most 4
  wrong characters for a CIN), even when one has errors. The page never drops a number.

## CIN rules

| Rule | Message (example) | Result |
|---|---|---|
| 21 characters | This has 20 characters. A CIN has 21. | Invalid |
| Part too short or long | Registration number has 5 characters. It must have 6. | Invalid |
| Part missing | State code is missing. | Invalid |
| Position 1 is L or U | Listing status must be L or U, not X. | Invalid |
| Digits only (industry, year, registration number) | Industry code must have only digits. Found O. | Invalid |
| Letters only (state, type) | State code must have only letters. Found 1. | Invalid |
| Letter or digit from another alphabet | State code must have only letters from A to Z. Found М from another alphabet. | Invalid |
| Year not in the future | Year 2031 is in the future. | Invalid |
| Year 1850 or later | Year 1700 is unusually early. | Check |
| State code known | State code XX is not one that we know. | Check |
| Type code known | Company type code ABC is not one that we know. | Check |
| Industry code is not 00000 | Industry code 00000 names no industry. | Check |
| Registration number is not 000000 | Registration number 000000 is unusual. | Check |
| Listed company is not a one person company | This number says listed, but one person companies are private. We found none listed in MCA data. | Check |
| Listed company is not another private type | Listed companies are rarely private. | Check |
| Old state code | OR is the earlier code for Odisha. Newer numbers use OD. | Note |

## LLPIN rules

| Rule | Message (example) | Result |
|---|---|---|
| 3 letters, hyphen, 4 digits | This has 7 characters. An LLPIN has 8, with the hyphen. | Invalid |
| Hyphen present | Hyphen is missing. | Invalid |
| First letter is A | MCA data has only LLPINs that start with A. | Check |
| Running number is not 0000 | Running number 0000 is unusual. | Check |

## Neither

| Input | Message |
|---|---|
| `F00003` | This looks like an FCRN, the number of a foreign company. It is not a CIN or an LLPIN. |
| `27AAACR5055K1Z5`, `GSTIN: 27AAACR5055K1Z5` | This has the format of a GSTIN, a GST number. It is not a CIN or an LLPIN. |
| `AAACR5055K`, `PAN: AAACR5055K` | This has the format of a PAN, an income tax number. It is not a CIN or an LLPIN. |
| Two numbers on a line | This line has more than one number. Put each number on its own line. |
| One number with other text | This line has other text beside the number. (The page suggests the number, unless it has an unknown code.) |
| Anything else | This is not a CIN or an LLPIN. A CIN has 21 characters, such as L17110MH1973PLC019786. An LLPIN looks like AAA-1234. |

## Expected output

| Input | Result | Type | Listed | State | Year | Company type |
|---|---|---|---|---|---|---|
| `L17110MH1973PLC019786` | Valid | Company | Listed | Maharashtra | 1973 | Public limited company |
| `U62013MH2023PTC411571` | Valid | Company | Unlisted | Maharashtra | 2023 | Private limited company |
| `AAA-1234` | Valid | LLP | Not in an LLPIN | Not in an LLPIN | Not in an LLPIN | LLP |

The CSV has these columns, plus the original input, the number checked, the messages and the
suggested correction.

## Phone page (720px wide or less)

- At 375 x 812, the first result is visible without a scroll after a paste. The introduction is
  hidden and the input is shorter while there are results (the same rule as up to 1100px).
- Line 1 of the meaning: company or LLP, listing status, company type. Line 2: state and
  "Incorporated 1973". A value that we do not know is left out. "Company" or "LLP" always shows.
- The number is one coloured strip with the incorrect characters marked. The words below it are
  underlined in the colour of their part. The meaning under each part shows only on wider pages.
- The "Valid means" text and the CSV button are below the results. Only the visual order changes:
  the Tab key and a screen reader still reach the CSV button before the results.

## Design

- Static files, no build step, no dependencies, no backend. Nothing leaves the browser.
- `js/data.js` holds codes and rules. `js/parser.js` holds logic and knows nothing about
  the page. `js/app.js` holds the page.
- The CIN breakdown is the main visual element. Each of the six parts has one colour, on the first
  visit and in every result, so a reader sees which characters give each meaning.
- Colour is never the only signal: parts have headings, and incorrect characters are underlined.
- Before a paste, the page shows what a CIN and an LLPIN contain.
- Above 1100px, the input stays on the left and the results are on the right. Below that, the
  input is above the results. After a paste the introduction is then hidden and the input is
  shorter, so the first result is visible at 1024 x 768 without a scroll.
- On pages wider than 720px, the column headings stay at the top while a long list scrolls.
- The typeface is Geist. Codes use Geist Mono, because its zero is different from the letter O.
  Both files are in `fonts/` with their licence (SIL Open Font License), from vercel/geist-font at
  commit d07fbc1. The fonts are about 138 KB of the 180 KB page.
- The page does not use the FileSure logo, and the footer says that the tool is independent.
- The page draws 200 results at a time, so 5,000 lines stay usable. Counts and the CSV cover
  every line.
