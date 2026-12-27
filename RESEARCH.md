---
tags: [cin, llpin, mca, research]
date: 2026-12-27
type: research
confidence: "high for structure and observed codes; low where marked"
---

# CIN and LLPIN formats

MCA appears not to publish a specification of either format. The main evidence is
therefore official MCA **data**, not an official rule: the
[RoC-wise Company Master Data][data] on data.gov.in (3,738,721 rows, updated
2026-10-13), queried through its API on 2026-12-27. A code marked "observed" occurs in
that data. Its meaning is read from the state, class and category columns of the same row.

## CIN: 21 characters

Example: `L17110MH1973PLC019786`

| Position | Meaning | Allowed values | Source | Confidence |
|---|---|---|---|---|
| 1 | Listing status | `L` listed, `U` unlisted | [MCA data][data], [TaxGuru][tg] | High |
| 2-6 | Industry (NIC) code | 5 digits. `00000` occurs on real listed companies. | [MCA data][data], [TaxGuru][tg] | High for 5 digits; the NIC edition used is not confirmed |
| 7-8 | State or registrar code | See "State codes" | [MCA data][data] | High for observed codes |
| 9-12 | Year of incorporation | 4 digits. Earliest listed company in the data: 1863 (`L50403WB1863PLC000114`). | [MCA data][data], [TaxGuru][tg] | High |
| 13-15 | Company type | See "Company type codes" | [MCA data][data], [Ofin][ofin] | High for 11 codes, low for `FLC` |
| 16-21 | Registration number | 6 digits | [MCA data][data], [TaxGuru][tg] | High |

The Registrar allots the number, and the law calls it "a distinct identity" for the
company: Companies Act 2013, [section 7(3)][s7].

## LLPIN: 7 characters and a hyphen

Example: `AAA-1234`

| Position | Meaning | Allowed values | Source | Confidence |
|---|---|---|---|---|
| 1-3 | Running series | 3 letters. Seen from `AAA` to `ADA`. | [MCA data][data] | High (observed) |
| 4 | Separator | `-` | [MCA data][data] | High (observed) |
| 5-8 | Running number | 4 digits | [MCA data][data] | High (observed) |

`AAA-0001` was registered on 2009-04-02 and `ADA-3801` on 2026-07-22. The range holds
562,227 rows. The letters run in order. They hold no state, year or listing status.

## Answers

### 1. Company type codes

| Code | Meaning | In MCA data? |
|---|---|---|
| PTC | Private limited company | Yes |
| PLC | Public limited company | Yes |
| OPC | One person company | Yes |
| NPL | Not-for-profit (section 8) company | Yes |
| GOI | Union government company | Yes |
| SGC | State government company | Yes |
| FTC | Private company, subsidiary of a foreign company | Yes; meaning from [Ofin][ofin] |
| GAP | Guarantee and association company, public | Yes |
| GAT | Guarantee and association company, private | Yes |
| ULL | Unlimited company, public | Yes |
| ULT | Unlimited company, private | Yes |
| FLC | Financial lease company, public | **No**; only [Ofin][ofin] and [TaxGuru][tg] list it |

`L` with `PTC` is unusual but real: `L24210MH1992PTC066114`. The data has 6 listed rows
of class "Private".

One person companies: 99,678 rows in the [MCA data][data] have this class.
None is listed. We found no law that directly says they cannot be listed.
The type exists since 1 April 2014, but about 280 of these companies were registered earlier, for
example `U22100MH1972OPC016011`. An older company can convert and keep its year.

### 2. State codes

Asked about by name:

| State | Old code | New code | Evidence |
|---|---|---|---|
| Odisha | OR (last seen 2023-01) | OD (first seen 2023-04) | MCA data |
| Uttarakhand | UR (last seen 2023-01) | UT (first seen 2023-04) | MCA data. `UK` and `UA` gave 0 rows in the two industry codes checked. |
| Telangana | AP (before the 2014 split), then TG | TS (first seen 2023-02) | MCA data; the 2014 change is an [MCA notice][apts] |
| Chhattisgarh | No earlier code found | CT | MCA data has 2 such rows in the industry codes checked. The one inspected, `U51909CT2010PTC020847`, is now in West Bengal. Company listing sites show Raipur companies with `CT`. `CG` gave 0 rows. |

"First seen" and "last seen" come from samples. They bracket the change; they do not
give its date. [Taxscan][taxscan] says that Telangana went back from TS to TG in May 2024, but
MCA data still shows companies incorporated in 2026 with TS. Accept both.

A state can have more than one code because some codes belong to a registrar office:

| State | Codes |
|---|---|
| Andaman and Nicobar Islands | AN |
| Andhra Pradesh | AP |
| Arunachal Pradesh | AR |
| Assam | AS |
| Bihar | BR |
| Chandigarh | CH |
| Dadra and Nagar Haveli | DN |
| Daman and Diu | DD |
| Delhi | DL, DC (2026) |
| Goa | GA |
| Gujarat | GJ |
| Haryana | HR |
| Himachal Pradesh | HP |
| Jammu and Kashmir | JK |
| Jharkhand | JH |
| Karnataka | KA |
| Kerala | KL |
| Ladakh | LH |
| Lakshadweep | LD (`LA` on one row, meaning not clear, so the checker treats it as unknown) |
| Madhya Pradesh | MP |
| Maharashtra | MH, PN (Pune), MR and ME (2026) |
| Manipur | MN |
| Meghalaya | ML |
| Mizoram | MZ |
| Nagaland | NL |
| Puducherry | PY |
| Punjab | PB |
| Rajasthan | RJ |
| Sikkim | SK |
| Tamil Nadu | TN, TZ (Coimbatore) |
| Tripura | TR |
| Uttar Pradesh | UP, UW (2026) |
| West Bengal | WB, WR (2026) |

All are observed in [MCA data][data]. `DC`, `ME`, `MR`, `UW` and `WR` were first seen after
[MCA opened new registrar offices][pib] on 16 February 2026. Most published code lists
do not have them. A `DC` number can have an older year (`U72200DC2008PLC469982`), so an
old year with a new code is not an error.

How the list was made: every code under industry codes 62099 (43 codes) and 99999 (32
codes), most of those under 72200, plus separate queries.

### 3. Check digit

No source describes one. Numbers with neighbouring serials exist (220696, 220698), which argues
against a check digit in the last six. No official statement says so either way.
**Result: a checker cannot detect a wrong but well-formed digit.**

### 4. Other LLPIN formats

None found. Two things look similar:
- `F` and 5 digits (for example `F00003`) is a foreign company registration number
  (FCRN). It is not a CIN or an LLPIN. About 5,350 rows.
- MCA forms mention an FLLPIN for foreign LLPs. No source gave its format.

## Facts that could not be confirmed

1. An official MCA specification or code list for the CIN or LLPIN. mca.gov.in refuses
   automated access (HTTP 403), so its pages were not read directly.
2. Any company that uses `FLC`.
3. The official meaning of the letters `DC`, `ME`, `MR`, `UW` and `WR`. The state comes from
   the data. The exact office comes from a secondary source that we could not open.
4. The exact dates of the OR/OD, UR/UT and TG/TS changes.
5. Why MCA data still shows TS if Telangana went back to TG.
6. Whether Chhattisgarh ever had a second code. The dataset has almost no rows for the
   state, so the absence of `CG` is weak evidence.
7. What `LA` means.
8. An official statement on a check digit.
9. The format of an FLLPIN.
10. Which NIC edition applies to which year.
11. That the state code list is complete. Codes were found by query, not from a list.

## Effects on the checker

- MCA data itself has malformed CINs (`U-6021PB1996PTC017865`) and impossible years
  (`U99999MP9076PTC326481`). A real company can fail a format check.
- The code can differ from the current state, because companies move.
- A valid format does not prove that the company exists or is active.

Other candidates have public repositories for this same assignment. One README was partly
read during a search. Nothing from it is used here.

[data]: https://www.data.gov.in/resource/registrars-companies-roc-wise-company-master-data
[tg]: https://taxguru.in/company-law/understanding-corporate-identification-number-cin.html
[ofin]: https://ofinlegal.com/tools-calculators/cin-llpin-lookup/
[s7]: https://www.advocatekhoj.com/library/bareacts/companies2013/7.php
[apts]: https://taxguru.in/company-law/mca-cin-companies-located-telangana-state.html
[taxscan]: https://www.taxscan.in/mca-portal-update-telangana-govt-orders-update-of-corporate-identification-numbers-from-ts-to-tg-uploaded/403048
[pib]: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2210213
