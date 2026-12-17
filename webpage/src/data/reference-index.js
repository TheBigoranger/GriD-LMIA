import { documentationRecords } from "./documentation-contracts.js";

const pages = "/GriD-LMIA/documents";

export const referenceGroups = [
  { id: "pdmat", label: "pdmat", description: "Function-backed known data and coefficient-backed Bernstein operations.", overview: { href: `${pages}/reference/pdmat/`, label: "pdmat overview" } },
  { id: "pdvar", label: "pdvar", description: "Direction-wise spline continuity, affine decisions, and rate-vertex differentiation.", overview: { href: `${pages}/reference/pdvar/`, label: "pdvar overview" } },
  { id: "pdlmi", label: "pdlmi", description: "Direct constraints and five opt-in finite certificate families.", overview: { href: `${pages}/reference/pdlmi/`, label: "pdlmi overview" } },
  { id: "pdbase-backend", label: "pdbase", description: "Public cell-wise storage, traversal, transformation, and matrix protocols.", overview: { href: `${pages}/reference/pdbase/`, label: "pdbase overview" } },
  { id: "shared-helpers", label: "Shared Helpers", description: "Public validation, grid, degree, continuity, rate-row, and Bernstein-convolution functions.", overview: { href: `${pages}/reference/shared-helpers/`, label: "helper guide" }, inventoryLabel: "helper.* API inventory" },
  { id: "setup", label: "Setup", description: "Repository installation and verification entry point.", overview: { href: `${pages}/getting-started/installation/`, label: "install_pd_lmi reference" } },
];

const groupFor = (owner) => ({
  pdmat: "pdmat",
  pdvar: "pdvar",
  pdlmi: "pdlmi",
  pdbase: "pdbase-backend",
  helper: "shared-helpers",
  root: "setup",
})[owner];

const typeFor = (record) => record.inherited_from
  ? `${record.kind}, inherited from ${record.inherited_from}`
  : record.kind;

export const referenceEntries = documentationRecords.map((record) => ({
  name: record.owner === "helper" ? `helper.${record.symbol}` : record.symbol,
  type: typeFor(record),
  task: record.supported_scope,
  group: groupFor(record.owner),
  href: `/GriD-LMIA${record.web_route_or_anchor}`,
  recordId: record.id,
}));
