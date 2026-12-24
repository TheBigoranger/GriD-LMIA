---
title: Shared Helper Utilities
description: Current backend-only +helper utilities shared across the package.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/documents/">Documents</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference-index/">Reference</a>
  <span>/</span>
  <span>Shared Helpers</span>
</nav>

The `+helper` namespace contains validation, grid, tensor-order, degree, rate-row, and Bernstein-convolution utilities.
They are support functions for maintainers. `bernTbl`,
`mapVals`, and `matSubs` are protected `pdbase` methods and therefore belong
on the [protected backend utilities](/GriD-LMIA/documents/reference/bernstein-utilities/)
page.
Explicit-degree function fitting is a private `pdmat` routine. Its limits appear on the [`pdmat` constructor page](/GriD-LMIA/documents/reference/pdmat/constructor/#explicit-degree-fitting-limits).

## <span id="helper-bernrestrict"></span>`helper.bernRestrict` And <span id="helper-refinevals"></span>`helper.refineVals`

```matlab
map = helper.bernRestrict(degree, lo, hi)
values = helper.refineVals(info, obj)
```

`bernRestrict` returns a square numeric map with `degree+1` rows and columns.
For a normalized interval `0 <= lo < hi <= 1`, it maps a column of original
Bernstein coefficients to the same polynomial on that subinterval using
de Casteljau subdivision. Both endpoint values are preserved. A degree that is
not a nonnegative integer, or an interval that violates `0 <= lo < hi <= 1`,
raises
`helper:InvalidRestriction`.

Restriction to $[\texttt{lo},\texttt{hi}]$ splits at $\tau=\texttt{hi}$ and keeps the left child when $\texttt{hi}<1$, then splits that child at $\tau=\texttt{lo}/\texttt{hi}$ and keeps the right child when $\texttt{lo}>0$. For degree two and the interval $[0,\frac12]$ the map has the rows $(1,0,0)$, $(1/2,1/2,0)$, and $(1/4,1/2,1/4)$, and `refineVals` applies the map of each axis in turn, which is the Kronecker product of the per-axis maps in label order.

`refineVals` accepts target grid metadata from `helper.mkGrid` and an ordinary
coefficient-backed object. The target grid refines the original grid with
identical outer bounds. It returns a nested coefficient tree preserving degree,
payload shape, label order, and existing symbolic decisions. Each source cell
is restricted separately, preserving both sides of a discontinuous seam.

```matlab
A = pdmat([0 1 3], {{0, 1}, {4, 6}}, Degree=1);
info = helper.mkGrid({[0 0.5 1 2 3]});
values = helper.refineVals(info, A);
assert(values{2}{end} == 1 && values{3}{1} == 4)
```

`refineVals` does not validate grid relationships, coefficient evidence, or
ordinary rows. The caller must check them first. Target nodes within `8*eps`
times the larger absolute outer
bound of an original node belong to that node, so rounding noise leaves every
cell within its faces. Public algebra requires matching physical
grids for rate-vertex tables, while `refineVals` accepts ordinary rows only.
See [exact algebra](/GriD-LMIA/documents/reference/pdmat/algebra/#continuity-and-exact-refinement).

## <span id="helper-cellget"></span>`helper.cellGet`

**Syntax:** `leaf = helper.cellGet(values,cellSubscripts)`.

Returns one nested physical-cell leaf. The caller supplies a validated tree and
one subscript per parameter axis. Ordinary MATLAB cell-access errors surface
for malformed internal use.

## <span id="helper-chk"></span>`helper.chk`

**Syntax:** `value = helper.chk(value,errorId,label,tags...)` or
`value = helper.chk(value,errorId,label,tags...,Name,Value)`.

Returns the unchanged value after the requested predicates pass. A failed
predicate raises the caller-owned `errorId`. The message is `label` followed by a
fixed phrase such as `" must be numeric."`, printed literally, so a percent sign
in `label` appears unchanged. Tags are `numeric`, `floating`, `real`, `cell`,
`struct`, `nonempty`, `scalar`, `vector`, `matrix`, `finite`, `integer`,
`positive`, `nonnegative`, `increasing`, and `rowbounds`. Named tests are
`Size`, `Numel`, `MinNumel`, `Min`, and `Max`. The `floating` tag accepts only
`double` and `single`. An unknown tag, or a named test that omits its value, raises
`helper:InvalidValidatorCall`.

## <span id="helper-combrows"></span>`helper.combRows`

**Syntax:** `rows = helper.combRows(vectors)`.

Returns Cartesian-product rows with earlier axes varying more slowly. This one
order governs tensor grid points, physical-cell subscripts, Bernstein labels,
and rate vertices. Callers validate the axis values.

## <span id="helper-iszero"></span>`helper.isZero`

**Syntax:** `tf = helper.isZero(value,mode,...)`.

Modes `"num"`, `"add"`, `"vals"`, and `"obj"` apply the package's numeric,
additive, coefficient-tree, and object evidence rules. The additive mode requires
floating-point inputs, so an integer zero fails its type check, while the numeric
mode accepts every numeric type. The placeholder of a function-only `pdmat` is
not treated as a coefficient tree of zeros. Bad modes and arity use
`helper:InvalidZeroMode` or `helper:InvalidZeroCall`.

## <span id="helper-mkgrid"></span>`helper.mkGrid`

**Syntax:** `info = helper.mkGrid(grid)` or
`info = helper.mkGrid(grid,owner)`.

Validates a nonempty cell array of finite, real, strictly increasing vectors
with at least two nodes and finite interval widths. Integer and `single` grid
vectors are converted to `double`, so later grid arithmetic follows
double-precision rules. Nodes that collapse during conversion are
rejected. Returns `Vectors`, tensor-product `Points`, `Bounds`,
and `NumNodes`. Errors use `<owner>:InvalidGrid` or
`<owner>:InvalidGridVector`. The default owner is `pdbase`.

## <span id="helper-mknest"></span>`helper.mkNest`

**Syntax:** `values = helper.mkNest(cellCounts,makeLeaf)`.

Constructs `values{i1}{i2}...{i_npar}` and calls `makeLeaf` once for each
physical-cell subscript row. Inputs are internal validated values. Allocation
or callback failures propagate.

## <span id="helper-normdeg"></span>`helper.normDeg`

**Syntax:** `degree = helper.normDeg(value,nPar,errorId,label)`.

Accepts one finite nonnegative integer scalar shorthand or an `nPar`-element
direction-wise vector. A scalar expands uniformly, a column vector is reshaped,
and every accepted result is a `1 × nPar` double row. Empty, nonnumeric,
complex, nonfinite, noninteger, negative, or incorrectly sized input raises the
caller-owned `errorId`. `label` supplies the public option name in the message
and defaults to `"Degree"`.

```matlab
degree = helper.normDeg([0; 2; 1], 3, ...
    "demo:InvalidDegree", "Degree")
```

```text
degree =
     0     2     1
```

## <span id="helper-normmode"></span>`helper.normMode`

**Syntax:** `mode = helper.normMode(value,owner)`.

**Arguments:** `value` is a nonempty character row or nonmissing string scalar.
`owner` is the class or package stem used in the error identifier.

**Output and shape:** `mode` is the lowercase string scalar `"fast"` or
`"strict"`.

**Validation:** Other text, missing strings, nonscalar text, and nontext input
raise `<owner>:InvalidValidationMode`.

**Limitations:** The mode is an internal validation setting for one call and
does not change the mathematical meaning.

**See Also:** [`pdbase constructor`](/GriD-LMIA/documents/reference/pdbase/constructor/) · [`pdlmi constructor`](/GriD-LMIA/documents/reference/pdlmi/constructor/)

## <span id="helper-rateverts"></span>`helper.rateVerts`

**Syntax:** `vertices = helper.rateVerts(rateBounds)`.

**Arguments:** `rateBounds` is an `ell × 2` lower/upper table, or empty.

**Output and shape:** `vertices` is `N × ell`, with the last axis varying
fastest. The rows enumerate $\mathcal V_{\mathcal R}=\prod_{s=1}^{\ell}\{\underline v_s,\overline v_s\}$ with $N_v=2^{\#\{s:\underline v_s<\overline v_s\}}$ rows. A fixed lower-equals-upper axis contributes one value. Thus `[3 3]`
returns one row and `[1 1; -3 5]` returns two distinct rows. Empty bounds
return an empty row table.

**Validation:** A nonempty `rateBounds` must be a finite real `ell × 2` matrix
with every lower bound at most its upper bound. Other input raises
`helper:InvalidRateBounds`.

**Limitations:** It only enumerates box vertices. It does not validate the rate
model or store coefficients. The owning APIs do both.

**See Also:** [`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/) · [`pdbase storage`](/GriD-LMIA/documents/reference/pdbase/storage-inspection/)

## <span id="helper-bernconvratios"></span>`helper.bernConvRatios`

**Syntax:** `ratios = helper.bernConvRatios(lhsLabels,lhsDegree,rhsLabels,rhsDegree)`
or `ratios = helper.bernConvRatios(...,outputLabels,outputDegree)`.

**Arguments:** Both label tables are row aligned and have `ell` columns. The
degree inputs are normalized `1 × ell` rows. The four-input form infers summed
labels and degrees. The six-input form accepts explicit row-aligned outputs,
including generator-shifted Gram labels.

**Output and shape:** `ratios` is an `N × 1` stable binomial-ratio vector, one
value per input label-pair row. For a left label $\vect i$ of degree $\vect a$, a right label $\vect j$ of degree $\vect b$, and an output label $\vect k$ of degree $\vect h$, the ratio is $\prod_{s=1}^{\ell}\binom{a_s}{i_s}\binom{b_s}{j_s}/\binom{h_s}{k_s}$. The four-input form sets $\vect h=\vect a+\vect b$ and $\vect k=\vect i+\vect j$, and the six-input form supplies $\vect h=2\vect d+\vect p+\vect q$ and $\vect k=\vect i+\vect j+\vect p$ for Gram maps. For instance $\binom{1}{0}\binom{1}{0}/\binom{2}{0}=1$ and $\binom{1}{1}\binom{1}{0}/\binom{2}{1}=\frac12$. A logarithmic binomial-ratio fallback handles
underflowing normalized weights and nonfinite intermediate ratios.

**Validation:** Bad arity, mismatched row counts, nonnormalized degrees,
out-of-range labels, or nonfinite values raise
`helper:InvalidBernConvRatios`.

**Limitations:** Inputs must already be paired in the intended plan order. The
helper returns only the plan weights, and the calling kernels multiply the
coefficient payloads.

**See Also:** [`helper.bernConvWeights`](#helper-bernconvweights) · [Coefficient Algebra](/GriD-LMIA/documents/math/coordinates-and-bernstein/coefficient-algebra/)

## <span id="helper-bernconvweights"></span>`helper.bernConvWeights`

**Syntax:** `weights = helper.bernConvWeights(labels,degree)`.

**Arguments:** `labels` is an `N × ell` table of nonnegative integer Bernstein
labels. `degree` is a normalized `1 × ell` nonnegative integer row, and
each label component is less than or equal to its degree component.

**Output and shape:** `weights` is `N × 1`. Row `q` contains the normalized
product binomial weight
`prod_s nchoosek(degree(s),labels(q,s)) / 2^sum(degree)`.

**Validation:** Empty, complex, nonfinite, noninteger, mis-sized, or
out-of-range inputs raise `helper:InvalidBernConvWeights`.

**Limitations:** The recurrence is designed to keep high-degree normalized
weights finite. It returns only the weights and does not multiply coefficients,
which the owning convolution kernel does.

**See Also:** [`helper.bernConvRatios`](#helper-bernconvratios) · [`pdbase prodVals`](/GriD-LMIA/documents/reference/bernstein-utilities/#pdbase-prodvals)

## <span id="helper-chkcont"></span>`helper.chkCont`

**Syntax:** `tf = helper.chkCont(values,cellCounts,degree)`,
`[tf,continuity] = helper.chkCont(values,cellCounts,degree,grids)`, or
`[tf,continuity] = helper.chkCont(values,cellCounts,degree,grids,maxOrders)`.

**Arguments:** `values` is a normalized nested coefficient tree.
`cellCounts` and `degree` are normalized `1 × ell` rows. Optional `grids`
supplies physical axis vectors, while `maxOrders` supplies scalar or
direction-wise verification caps. Omitted grids use unit-width cells. Omitted
`maxOrders` verifies every order through the axis degree. Pass `maxOrders=0`
to verify value continuity only.

**Output and shape:** `tf` is one logical scalar indicating whether every
requested seam order matches. The second output classifies the highest proved
order per direction, capped by `maxOrders` when supplied. It is `-1` after a
value mismatch and `Inf` after all orders through the axis degree pass.
Physical derivatives use forward differences divided by the corresponding
cell-width power across complete tensor faces, matrix entries, and stored rows.
Let $L_j$ and $R_j$ be the coefficients whose axis label is $j$, for every tangential label, matrix entry, and rate row. Derivative order $q$ passes when

$$
\frac{1}{h_L^{q}}\sum_{j=0}^{q}(-1)^{q-j}\binom{q}{j}L_{m-q+j}
=
\frac{1}{h_R^{q}}\sum_{j=0}^{q}(-1)^{q-j}\binom{q}{j}R_j.
$$

For the coefficients `{0,1}` and `{1,3}` with unit widths, $q=0$ compares $L_1=1$ with $R_0=1$ and passes, while $q=1$ compares $L_1-L_0=1$ with $R_1-R_0=2$ and fails.

**Validation:** The helper classifies and preserves existing internal storage.
Numeric faces use the tolerance
`max(1e-9*max(norm(lhs,'fro'),norm(rhs,'fro')), 64*eps*mag)`, where `mag` is the
weighted magnitude of the difference-stencil inputs divided by the cell-width
power. The tolerance is purely relative to the derivative size plus a rounding
allowance proportional to the stencil inputs. Tiny-scale data therefore keep a
real discontinuity visible, and a large common offset stays inside the
rounding allowance. Affine `sdpvar` faces compare their complete bases exactly.
Finite numeric faces are rescaled together if their norms overflow. Nonfinite
scaled faces fail the continuity check. Exact numeric zero derivatives stay
zero when a tiny cell-width power underflows.

**Limitations:** Inputs are assumed structurally valid. The function does not
change the input coefficients or enforce continuity. The constructors enforce
it. Mismatched
argument lengths raise `helper:InvalidContinuityInput`.

**See Also:** [`pdmat constructor`](/GriD-LMIA/documents/reference/pdmat/constructor/) · [`pdvar value`](/GriD-LMIA/documents/reference/pdvar/value/) · [`helper.resolveCont`](#helper-resolvecont) · [`helper.normCont`](#helper-normcont)

## <span id="helper-normcont"></span>`helper.normCont`

**Syntax:** `continuity = helper.normCont(value,nPar,cellCounts,degree,owner)` or
`continuity = helper.normCont(value,nPar,[],[],owner)`.

**Arguments:** `value` is a scalar or `1 × nPar` request of nonnegative integers
or `Inf`. `nPar` is the parameter count. `cellCounts` and `degree` are
`1 × nPar` rows. Pass `[]` for both to validate the request only. `owner` is
the class name used in the error identifier.

**Output and shape:** `continuity` is a `1 × nPar` double row. A scalar request
expands to every direction. When `cellCounts` and `degree` are supplied, an
order at least the axis degree, or any order on a single-cell axis, is stored
as `Inf`. With cell counts $N_s$, degrees $m_s$, and requested orders $r_s$, the rule is $r_s\leftarrow\infty$ when $N_s=1$ or $r_s\ge m_s$, and $r_s$ otherwise.

**Validation:** Empty, nonnumeric, complex, `NaN`, fractional, negative, or
incorrectly sized requests raise `<owner>:InvalidContinuity`.

**Limitations:** The helper only normalizes the request. The `pdmat` and
`pdvar` constructors call it for their `Continuity` option and own the
`ScalarContinuityExpansion` warning and the verification of the requested lower
bound.

**See Also:** [`pdmat constructor`](/GriD-LMIA/documents/reference/pdmat/constructor/#direction-wise-continuity) · [`pdvar constructor`](/GriD-LMIA/documents/reference/pdvar/constructor/#direction-wise-continuity) · [`helper.resolveCont`](#helper-resolvecont)

## <span id="helper-resolvecont"></span>`helper.resolveCont`

**Syntax:** `continuity = helper.resolveCont(values,grid,degree,propagated)`.

**Arguments:** `values` is a nested coefficient tree. `grid` is the cell array of
physical grid vectors. `degree` is a `1 × ell` row. `propagated` is `[]` for full
inference, or a lower-bound row that may contain `-1`.

**Output and shape:** `continuity` is a `1 × ell` row. An empty `propagated`
argument runs full inference through [`helper.chkCont`](#helper-chkcont). A
propagated `-1` is raised only to order zero, and only where the coefficients
prove value continuity. Cancellation can restore a seam match while leaving
higher orders unproven, so the recovery claims at most `C0`. Other entries
return unchanged.

**Validation:** The helper assumes a structurally valid tree and a grid with one
vector per parameter.

**Limitations:** `pdmat` and `pdvar` result builders share this one rule, so
known and decision data classify continuity identically after cancellation or
selection.

**See Also:** [`helper.chkCont`](#helper-chkcont) · [`pdmat algebra`](/GriD-LMIA/documents/reference/pdmat/algebra/#continuity-and-exact-refinement)

## <span id="coefficient-algebra-implementation"></span>Implementation Notes For Coefficient Algebra

The [Coefficient Algebra](/GriD-LMIA/documents/math/coordinates-and-bernstein/coefficient-algebra/)
page gives the formulas. The code that applies them is organized as follows.

| Step | Code | Call graph |
| :--- | :--- | :--- |
| Align grids and rate bounds | `mergeGrid` forms the common grid and `helper.refineVals` restricts the coefficients to it. | [Algebra](/GriD-LMIA/documents/reference/pdmat/algebra/) |
| Elevate | `elevRow` builds one sparse matrix per pair of degrees. `elevData` reuses it for every cell and rate row. | [`elevate`](/GriD-LMIA/documents/reference/pdmat/elevate/) |
| Multiply | `prodVals` computes the label pairs and weights once, then multiplies the coefficient blocks of every cell and rate row. | [Algebra](/GriD-LMIA/documents/reference/pdmat/algebra/) |
| Differentiate | `rhodiff` takes the differences, elevates the partials, and combines them with the rows of `helper.rateVerts`. | [`rhodiff`](/GriD-LMIA/documents/reference/pdmat/rhodiff/) |

For elevation, the coefficient matrices of one row are packed into $\vect c$.
With $q$ scalar entries per matrix, the elevated row is
$\vect c\left(E_{\vect M\leftarrow\vect m}^\top\otimes I_q\right)$.

Numeric and affine coefficients go through the same product code, so existing
YALMIP variables are kept. Reusing a plan preserves the represented function,
the constraint order, and the size of every semidefinite block. Numeric results
may differ in the last digits because sums are formed in another order.

## Ordering Example

```matlab
helper.combRows({0:1, 10:10:20})
```

```text
ans =
     0    10
     0    20
     1    10
     1    20
```

## See Also

[`protected pdbase utilities`](/GriD-LMIA/documents/reference/bernstein-utilities/) ·
[`pdbase storage`](/GriD-LMIA/documents/reference/pdbase/storage-inspection/) ·
[`pdmat indexing`](/GriD-LMIA/documents/reference/pdmat/indexing-and-inspection/) ·
[`pdvar indexing`](/GriD-LMIA/documents/reference/pdvar/indexing-and-inspection/) · [Gridding And Local Coordinates](/GriD-LMIA/documents/math/gridding-and-degree/) · [Rate-Box Reduction And Interface Analysis](/GriD-LMIA/documents/math/modeling-and-analysis/rate-box-and-interface-analysis/)
