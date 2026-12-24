export const versionHistory = [
  {
    version: "v1.6.1",
    date: "2026-12-24",
    status: "current documentation snapshot and latest tagged GitHub Release",
    summary: "Makes pdmat FunctionHandle read-only after construction and publishes the rewritten manuals, with an introduction to splines and Bernstein polynomials. The v1.6 line adds the pdlmi useDirect selector, scalar division and element-wise scaling of known data, and explicit errors for unsupported operators and matrix operations. A 1-by-1 pdmat now expands like a numeric scalar, trace requires square payloads, and comparing a square object with a nonzero scalar raises an ambiguity error. Single-precision input enters as double, direct pdbase construction validates every cell by default, order-only certificate options warn, and toYalmip reports an inconclusive result for a Gram certificate that contains a numeric false entry.",
    changes: [
      "Rejects an assignment to pdmat FunctionHandle with MATLAB:class:SetProhibited, as for every other property. In v1.6.0 the assignment succeeded and could leave the function and the stored coefficients of one object inconsistent. Construct a new pdmat to change the function.",
      "Corrects the help examples of the six certificate selectors, removes the Java dependency of the installer tests, and rewrites both manuals with an introduction to splines and Bernstein polynomials, new solved examples, and rebuilt interactive figures.",
      "Introduced in v1.6.0: adds the public pdlmi useDirect selector. It rebuilds the stored residual with default Direct coefficient assembly, clears any relaxation, accepts equality wrappers, and leaves the source wrapper unchanged.",
      "Introduced in v1.6.0: adds scalar scaling and division of pdmat and pdvar through times, rdivide, ldivide, mrdivide, and mldivide, with InvalidDivisor for a zero or nonfinite divisor. The operators lt, gt, ne, mpower, and power and the operations permute, ipermute, circshift, and kron raise UnsupportedOperator or UnsupportedOperation. Plotting a pdvar raises pdvar:UnsupportedPlot.",
      "Introduced in v1.6.0: expands a 1-by-1 pdmat like a numeric scalar in addition, subtraction, concatenation, and entry-wise comparison. Comparing an n-by-n object (n > 1) with a nonzero scalar raises AmbiguousScalarComparison, so write eye(n) for an LMI shift. The trace of a nonsquare payload raises InvalidTrace.",
      "Introduced in v1.6.0: converts single-precision grids, coefficients, function outputs, and operands to double on entry. Direct pdbase construction validates every supplied cell by default, caps the coefficient count at 1e6 per cell, and checks SourceSummary and flag options. pdmat rejects an explicitly empty source and a pdvar or sdpvar assignment value. Missing required inputs raise InvalidInput or InvalidPoint.",
      "Introduced in v1.6.0: warns with an Implicit identifier when PutinarOrder, FullBoxOrder, SparsePutinarOrder, CliqueSize, SparseFullBoxOrder, or BandWidth selects a family alone, and raises ConflictingFullBoxOptions for UseFullBoxPreorder=false with FullBoxOrder. The semidefinite classification uses a relative Hermitian tolerance, and toYalmip reduces decision-free pdvar residuals and Gram certificates with numeric false entries to one logical result. In two or more parameters, useSpPut with window size one is documented as unrelated to Direct by inclusion.",
      "Introduced in v1.6.0: moves fitVals out of the public helper package, adds the helper functions normCont and resolveCont, validates the input of helper.rateVerts and helper.bernRestrict, and makes helper.chkCont verify every order through the axis degree by default. Common-grid merging treats nodes that differ only by rounding noise as one node, and isequal uses a purely relative tolerance.",
    ],
    compatibility: "The v1.6.1 patch keeps the public API and the numerical behavior of v1.6.0. When you move from v1.5, update code that relied on the earlier behavior of a nonsquare trace, a comparison of a square object with a nonzero scalar, UseFullBoxPreorder=false together with FullBoxOrder, an empty pdmat source, helper.fitVals, and the three-argument helper.chkCont check that covered order zero only. Pass ValidationMode as fast to restore first-cell validation in direct pdbase construction. The v1.6.1 full-suite and coverage runs each passed 964/964 runtime tests, including the 216-entry API gate. Production coverage is 3965/4100 statements (96.71%) and 2048/2176 decisions (94.12%). The documentation inventory lists 244 public API records.",
    evidence: { label: "v1.6.1 Release", href: "https://github.com/TheBigoranger/GriD-LMIA/releases/tag/v1.6.1" },
  },
  {
    version: "v1.5.2",
    date: "2026-10-13",
    status: "final v1.5 release",
    summary: "Adopts the standard MIT License for the original source code, tests, examples, manual, and website content, with copyright (c) 2026 Yicheng Xu. The v1.5 line adds direction-wise Continuity lower bounds with higher-order spline decisions, exact Bernstein restriction for common-grid algebra, and floating-point hardening of coefficient arithmetic, decision metadata, and continuity checks. The manuals cover 197 public symbols.",
    changes: [
      "Ships the complete MIT License and states its scope in both manuals and the package README. Third-party dependencies and reproduced materials retain their own licenses.",
      "Keeps paper citation optional and synchronizes release-pinned installation, download links, and the 197-record documentation inventory at v1.5.2.",
      "Introduced in v1.5.0: direction-wise Continuity lower bounds, verified known-data seam orders, higher-order spline decisions with zero auxiliary continuity equalities, propagation of contributing directional orders through differentiation, and exact Bernstein restriction for common-grid algebra.",
      "Introduced in v1.5.1: double and single numeric coefficient payloads and constants, integer grid coordinates converted to double, ContainsDecision cleared when slicing or overwriting removes the last affine decision, stabilized high-degree Bernstein evaluation and binomial ratios, rescaled large continuity faces, and five source-grounded public examples.",
    ],
    compatibility: "MATLAB APIs, numerical behavior, and dependencies are preserved relative to v1.5.1. Convert integer coefficient payloads and constants explicitly with double or single. Default decision construction remains C0, and higher-order spline controls generally differ from physical-node values. The accepted v1.5.1 gate passed 886/886 runtime tests, including the 171-entry API gate, with production coverage of 3751/3874 statements (96.82%) and 1929/2042 decisions (94.47%). The earlier v1.5.0 gate passed 848 cases with 96.80% statement and 94.35% decision coverage. Each figure describes its own release.",
    evidence: { label: "v1.5.2 Release", href: "https://github.com/TheBigoranger/GriD-LMIA/releases/tag/v1.5.2" },
  },
  {
    version: "v1.4.3",
    date: "2026-09-04",
    status: "final v1.4 source and documentation snapshot",
    summary: "Expands 141 test files to 809 cases and verifies 169 API entries. The v1.4 line adds dimension-compatible products between a real affine two-dimensional sdpvar and coefficient-backed pdmat in either order, terminal pdlmi concatenation with YALMIP constraints and lists, and seven source-grounded examples. Function-only arithmetic rejects zero shortcuts, two active rate-row operands are rejected even when zero, and a fixed rate vertex keeps its 1-by-1 cell container.",
    changes: [
      "Expands tensor, affine, rejection, and certificate regressions to 809 cases across 141 files.",
      "Keeps function-only zero and cancellation arithmetic unsupported and preserves a one-row cell container for a fixed rate vertex.",
      "Introduced in v1.4.0: affine sdpvar-by-pdmat products in either order with scalar broadcasting and compatible rectangular matrices. They return pdvar, reuse the existing decisions, and retain known grid, degree, continuity, and rate metadata. Ordinary RateBounds with zero stored rows is metadata.",
      "Introduced in v1.4.2: terminal horizontal and vertical pdlmi concatenation that retains operand order and the empty-list identity, seven problem-named examples, and separate source and PDF-only publication builds.",
    ],
    compatibility: "Two active rate-row operands cannot multiply, including all-zero operands. Bracket composition of pdlmi returns YALMIP constraints, so apply certificate selectors before concatenation. Nonlinear or complex symbolic factors remain unsupported. This source and documentation snapshot is not a tagged Release.",
    evidence: { label: "Published source snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/952a9039376ccccf022df23827b414a9650411b2" },
  },
  {
    version: "v1.3.8",
    date: "2026-08-10",
    status: "final v1.3 documentation snapshot",
    summary:
      "Consolidates the v1.3 public API, product and certificate-plan explanations, and sliding tensor-window certificates, then repairs printable and Web layout at narrow or page-boundary conditions and aligns both mathematical appendices with the main manual style.",
    changes: ["Consolidates the public bernTable, elevate, normDeg, and use* names with reusable elevation, product, Direct, Pólya, and Bernstein–Gram plans.", "Documents SparsePutinar and SparseFullBox tensor windows and repairs narrow-screen and printable appendix layouts."],
    compatibility: "Cumulative migration from v1.2: these names changed during the v1.3 line and are collected at its final documentation snapshot. Removed names have no compatibility aliases. This row does not imply a v1.3.8 tag or that every rename occurred in this patch.",
    migration: [
      ["bernsteinTable", "bernTable"],
      ["applyPolya", "usePolya"],
      ["applyPutinar", "usePutinar"],
      ["applySparsePutinar", "useSpPut"],
      ["applySparseFullBoxPreorder", "useSpBox"],
      ["applyFullBoxPreorder", "useFullBox"],
      ["elevVals", "elevate"],
      ["normalizeDegree", "normDeg"],
    ],
    migrationNote: "Constructor-option and selected-state names remain unchanged, including UsePolya, PutinarOrder, and UseSparseFullBoxPreorder. Update callable names while preserving those options and inspectable properties.",
    evidence: { label: "Published v1.3.8 documentation snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/1f07ab91e8d68d0d6e7d815ec08f2b70bc3eba80" },
  },
  {
    version: "v1.2.4",
    date: "2026-08-05",
    status: "final v1.2 documentation snapshot",
    summary:
      "Retains the final v1.2 manual snapshot before the v1.3 public API cutover.",
    changes: ["Adds SparsePutinar tensor windows, overlapping coefficient accumulation, canonical endpoints, and validation guidance.", "Expands Gram/SOS background and the software-paper citation."],
    compatibility: "This final v1.2 documentation snapshot predates the cumulative v1.3 API renames listed above and is not a tagged Release.",
    evidence: { label: "Published documentation snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/c152d7642c493b352d94a3dddfa1784fb8a3c3b2" },
  },
  {
    version: "v1.1.6",
    date: "2026-07-28",
    status: "final v1.1 documentation snapshot",
    summary:
      "Unifies tensor-grid, cell, Bernstein-degree, residual, target, and Gram notation across both manuals, expands the Bernstein convolution and Gram foundations, and adds the first coefficient-algebra explorers.",
    changes: ["Aligns tensor-grid, cell, degree, residual, target, and Gram notation across both manuals.", "Adds coefficient-algebra explorers and expands Bernstein convolution and Gram foundations."],
    compatibility: "This retained documentation milestone does not change the MATLAB API. It is not represented as a tagged Release.",
    evidence: { label: "Published v1.1.6 documentation snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/8ee81ccf9f501f231e7eb4213a9e39a738425dd0" },
  },
  {
    version: "v1.0.0",
    date: "2026-07-19",
    status: "previous · 6d19619",
    summary:
      "Marks the first stable public release of the documented package workflow. It consolidates installation and test-suite verification, the pdbase/pdmat/pdvar/pdlmi object model, continuous arbitrary-degree decision storage and rate-vertex differentiation, MATLAB-style matrix operations and indexing, and direct, Pólya, Putinar, and full-box finite certificate assembly. This milestone records the implemented and tested surface while preserving runtime behavior.",
    changes: ["Consolidates the four-class object model, continuous decision storage, rate vertices, matrix operations, and finite certificates.", "Documents installation, suite verification, affine-expression limits, tensor-box geometry, certificate sufficiency, and solver ownership."],
    compatibility: "The first stable release records the implemented and tested surface. Later API migrations are documented in the v1.3.8 entry.",
    evidence: { label: "v1.0.0 Release", href: "https://github.com/TheBigoranger/GriD-LMIA/releases/tag/v1.0.0" },
  },
  {
    version: "v0.4.7",
    date: "2026-07-18",
    status: "historical source snapshot",
    summary:
      "Completed the v0.4 manual and Web explorer refresh around the LPV-to-cell-wise-Bernstein-to-solver workflow, including installer guidance, the public API reference, mathematical cross-references, and storage-transformation examples.",
    changes: ["Refreshes the manual and Web explorers around LPV modeling, cell-wise Bernstein data, and solver export.", "Adds installer guidance, mathematical links, and storage-transformation examples."],
    compatibility: "Historical snapshot; use current installation and API pages for supported calls.",
    evidence: { label: "Published source snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/428d35be85c65c2bd60e46fca09c3fb19059c798" },
  },
  {
    version: "v0.3.6",
    date: "2026-07-16",
    status: "previous · fe74a65",
    summary:
      "Completed the renamed pdbase, pdmat, pdvar, and pdlmi reference, expanded cell-wise Bernstein and solver examples, documented direct, Pólya, Putinar, and full-box certificates, and refreshed the printable and Web plotting assets across the v0.3 line.",
    changes: ["Completes the pdbase, pdmat, pdvar, and pdlmi naming transition and forward Bernstein coordinates.", "Adds Putinar and FullBox certificate documentation, independent SOS checks, and entry-wise inequality boundaries."],
    compatibility: "Historical names and validation evidence belong to this snapshot; current APIs are indexed in the reference manual.",
    evidence: { label: "Published source snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/fe74a65ce3b9f8275a5fb626d226d6b773a2bdf5" },
  },
  {
    version: "v0.2.12",
    date: "2026-07-13",
    status: "previous · 98b63e5",
    summary:
      "Published the second complete manual and Web-reference milestone across the v0.2 line, including matrix-function plotting and algebra, derivative-aware decision expressions, finite LMI assembly, and the full-box certificate interface.",
    changes: ["Completes the known-data, decision-expression, and LMI layers with rate-aware differentiation and finite assembly.", "Adds matrix-function plotting, structural algebra, Pólya selection, and deterministic reference examples."],
    compatibility: "Historical API snapshot predating the completed public rename.",
    evidence: { label: "Published source snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/98b63e53a157fa4dfc954d4a02181368ae906383" },
  },
  {
    version: "v0.1.0",
    date: "2026-07-03",
    status: "previous · 63c06ee",
    summary: "Introduced the pdbase foundation and the first package manual for the v0.1 line.",
    changes: ["Introduces the original grid/storage foundation, Bernstein traversal, validation, and helper contracts.", "Provides the first package manual."],
    compatibility: "Historical foundation snapshot, not the current modeling interface.",
    evidence: { label: "Published source snapshot", href: "https://github.com/TheBigoranger/GriD-LMIA/commit/63c06ee09559f6c44e7ff7da43f995c61856012c" },
  },
];

export const historyPolicy = {
  sourceOfTruth: "doc/manual.tex",
  updateRule:
    "Change the TeX manual version first, then run the source-mode webpage build to refresh generated publication data.",
  appendRule:
    "Keep the current documentation snapshot, the latest GitHub Release, and the final patch release for each earlier completed minor line, unless the user explicitly requests another history policy.",
};
