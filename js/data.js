// Reference data. Sources and confidence for every code are in RESEARCH.md.

// "error" = Invalid, "warning" = Check, "note" = still Valid. See SPEC.md, "Decided by Parth".
export const RULES = {
  unknownState: "warning",
  unknownType: "warning",
  oldState: "note",
  duplicate: "note",
  futureYear: "error",
  noIndustry: "warning",
  earliestYear: 1850,
};

export const STATES = {
  AN: "Andaman and Nicobar Islands",
  AP: "Andhra Pradesh",
  AR: "Arunachal Pradesh",
  AS: "Assam",
  BR: "Bihar",
  CH: "Chandigarh",
  CT: "Chhattisgarh",
  DC: "Delhi",
  DD: "Daman and Diu",
  DL: "Delhi",
  DN: "Dadra and Nagar Haveli",
  GA: "Goa",
  GJ: "Gujarat",
  HP: "Himachal Pradesh",
  HR: "Haryana",
  JH: "Jharkhand",
  JK: "Jammu and Kashmir",
  KA: "Karnataka",
  KL: "Kerala",
  LD: "Lakshadweep",
  LH: "Ladakh",
  ME: "Maharashtra",
  MH: "Maharashtra",
  ML: "Meghalaya",
  MN: "Manipur",
  MP: "Madhya Pradesh",
  MR: "Maharashtra",
  MZ: "Mizoram",
  NL: "Nagaland",
  OD: "Odisha",
  OR: "Odisha",
  PB: "Punjab",
  PN: "Maharashtra",
  PY: "Puducherry",
  RJ: "Rajasthan",
  SK: "Sikkim",
  TG: "Telangana",
  TN: "Tamil Nadu",
  TR: "Tripura",
  TS: "Telangana",
  TZ: "Tamil Nadu",
  UP: "Uttar Pradesh",
  UR: "Uttarakhand",
  UT: "Uttarakhand",
  UW: "Uttar Pradesh",
  WB: "West Bengal",
  WR: "West Bengal",
};

export const NEWER_STATE_CODE = { OR: "OD", UR: "UT" };

export const COMPANY_TYPES = {
  PTC: "Private limited company",
  PLC: "Public limited company",
  OPC: "One person company",
  NPL: "Not-for-profit (section 8) company",
  GOI: "Union government company",
  SGC: "State government company",
  FTC: "Private subsidiary of a foreign company",
  GAP: "Guarantee and association company (public)",
  GAT: "Guarantee and association company (private)",
  ULL: "Unlimited company (public)",
  ULT: "Unlimited company (private)",
  FLC: "Financial lease company (public)",
};

export const PRIVATE_TYPES = ["PTC", "OPC", "FTC", "GAT", "ULT"];

// kind: "letter" or "digit", or a string that lists the only characters allowed.
export const CIN_PARTS = [
  { id: "listing", name: "Listing status", length: 1, kind: "LU" },
  { id: "industry", name: "Industry code", length: 5, kind: "digit" },
  { id: "state", name: "State code", length: 2, kind: "letter" },
  { id: "year", name: "Year", length: 4, kind: "digit" },
  { id: "type", name: "Company type code", length: 3, kind: "letter" },
  { id: "number", name: "Registration number", length: 6, kind: "digit" },
];

export const LLPIN_PARTS = [
  { id: "series", name: "Series", length: 3, kind: "letter" },
  { id: "hyphen", name: "Hyphen", length: 1, kind: "-" },
  { id: "number", name: "Running number", length: 4, kind: "digit" },
];
