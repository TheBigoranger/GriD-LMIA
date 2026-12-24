---
title: pdbase Constructor
description: Validated backend construction for shared grid and cell-wise Bernstein storage.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/documents/">Documents</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference-index/">Reference</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference/pdbase/">pdbase</a>
  <span>/</span>
  <span>Constructor</span>
</nav>

## Purpose

`pdbase` holds the common grid, payload-shape, degree, local-value, continuity,
decision, and rate metadata that `pdmat` and `pdvar` inherit. Direct
construction is mainly useful for backend tests and maintainers, while modeling
code normally starts with a [`pdmat`](/GriD-LMIA/documents/reference/pdmat/constructor/)
or [`pdvar`](/GriD-LMIA/documents/reference/pdvar/constructor/).

## Syntax

```matlab
obj = pdbase(gridVectors, matrixSize, degree)
obj = pdbase(gridVectors, matrixSize, degree, localValues)
obj = pdbase(gridVectors, matrixSize, degree, localValues, Name=Value)
obj = pdbase(..., Continuity=orders)
obj = pdbase(..., IsContinuous=tf)  % Legacy alias
obj = pdbase(..., ValidationMode=mode)
```

## Arguments And Options

| Input | Contract |
| :--- | :--- |
| `gridVectors` | Nonempty cell array of finite, real, strictly increasing vectors, each with at least two nodes and finite interval widths. Integer and `single` nodes are converted to `double`. Collapsing adjacent nodes are rejected. |
| `matrixSize` | Positive integer row vector `[rows columns]`. |
| `degree` | One finite nonnegative integer scalar shorthand or an `npar`-element direction-wise vector. A scalar expands uniformly, and the result is stored as a `1 × npar` row. |
| `localValues` | Optional nested physical-cell tree. An ordinary leaf is a `1 × prod(degree+1)` coefficient cell. A rate-dependent leaf is a rate-row-by-coefficient cell array. |
| `Continuity` | Direction-wise lower bounds: `-1`, nonnegative integers, or `Inf`. Scalar input expands uniformly. Default `-1`. The backend stores these bounds as given and does not check them against the coefficients. |
| `IsContinuous` | Legacy parse-only alias: `true` maps to order zero, `false` to `-1`. Supplying both continuity options or repeating either raises `pdbase:ConflictingContinuityOptions`. |
| `ContainsDecision` | Logical scalar metadata, or the numeric scalars `0` and `1`. Default `false`. Other values raise `pdbase:InvalidOptions`. |
| `RateBounds` | Empty or finite `npar × 2` lower/upper bounds with each lower bound less than or equal to its upper bound. |
| `SourceSummary` | Scalar text label, stored as a string. Default `"coefficient-backed"`. Other input raises `pdbase:InvalidSourceSummary`. |
| `ValidationMode` | Case-insensitive scalar text `"fast"` or `"strict"`. Default `"strict"` for direct `pdbase` construction, transient for the current construction. The `pdmat` and `pdvar` constructors keep their own default `"fast"`. |

When `localValues` is omitted or empty, each physical cell receives a
coefficient-backed zero payload with the requested matrix size. Explicit
rate-row payloads require nonempty `RateBounds`. `RateBounds` alone is metadata
and leaves `NumRateRows=0`. An explicitly empty `localValues` (`[]` or `{}`) is treated as an omitted argument and gives the zero object. A nonzero `NumRateRows` without explicit rate-row `localValues` raises `pdbase:InvalidRateBounds`. A degree that implies more than `1e6` coefficients per cell raises `pdbase:DegreeTooLarge`. A leading text argument always starts the `Name=Value` list, so an unknown first option name reports `pdbase:UnknownOption`. Option names are case-sensitive.

Numeric coefficient payloads must use finite real `double` or `single` matrices.
Integer payloads require explicit conversion. Single-precision operands enter as `double`, so mixed single and double arithmetic keeps double precision. Affine `sdpvar` payloads remain
supported subject to the existing decision metadata and shape checks.

## Returned Object

The returned value has private-set `GridInfo`, `MatrixSize`, direction-wise
row-vector `Degree`,
`LocalValues`, `Continuity`, dependent `IsContinuous=all(Continuity>=0)`, `ContainsDecision`, `NumRateRows`, `RateBounds`,
and `SourceSummary` properties. It is a value object: later
operations return new values while preserving the source.

Let $\ell$ be the number of parameters and $k_s$ the node count of axis $s$. A raw
`pdbase` holds the defaults in the third column when its constructor omits the option.

| Property | Class and size | Raw default | Stored information |
| :--- | :--- | :--- | :--- |
| `GridInfo` | scalar structure | from `gridVectors` | `Vectors` is a $1\times\ell$ cell of double rows, `Points` is $\prod_{s=1}^{\ell}k_s$-by-$\ell$ in combination order, `Bounds` is $\ell\times2$, and `NumNodes` is $1\times\ell$. |
| `MatrixSize` | $1\times2$ double | from `matrixSize` | The row and column counts of every coefficient. |
| `Degree` | $1\times\ell$ double | from `degree` | Direction-wise Bernstein degree. A scalar input expands uniformly. |
| `LocalValues` | $\ell$-level nested cell | zero matrices in every cell | Coefficient leaves in `lbls(obj)` order, with one row per rate vertex when rate rows are active. |
| `Continuity` | $1\times\ell$ double | $-1$ | Stored lower bounds. `pdbase` stores the bound as given, and subclasses establish the evidence. |
| `IsContinuous` | logical scalar, dependent | `false` | Equal to `all(obj.Continuity >= 0)`. The value is computed on every access. |
| `ContainsDecision` | logical scalar | `false` | True when a payload holds a YALMIP decision. |
| `NumRateRows` | nonnegative double | $0$ | Rate-vertex rows per coefficient leaf. |
| `RateBounds` | empty or $\ell\times2$ double | `[]` | Rate box for the parameter derivatives, stored apart from `LocalValues`. |
| `SourceSummary` | string scalar | `"coefficient-backed"` | Origin text. A raw `pdbase` accepts any scalar text. `pdmat` stores `"coefficient-backed"`, `"function"`, `"function-bernstein"`, or `"derivative"`. `pdvar` stores `"decision"` for a constructor result, `"expression"` for an algebra, indexing, or assignment result, or `"derivative"` after `rhodiff`. |

```matlab
obj = pdbase({[0 1 2], [10 20]}, [2 3], [1 0], ...
    Continuity=[0 Inf], RateBounds=[-1 1; -2 2]);
gridVectors = obj.GridInfo.Vectors
gridPoints = obj.GridInfo.Points
nodeCounts = obj.GridInfo.NumNodes
continuity = obj.Continuity
isContinuous = obj.IsContinuous
containsDecision = obj.ContainsDecision
rateRowCount = obj.NumRateRows
rateBounds = obj.RateBounds
sourceSummary = obj.SourceSummary
try
    obj.Degree = 2;
catch err
    setProhibitedId = err.identifier
end
```

```text
gridVectors = 1×2 cell array
    {[0 1 2]}    {[10 20]}

gridPoints = 6×2 double
     0    10
     0    20
     1    10
     1    20
     2    10
     2    20

nodeCounts = 1×2 double
     3     2

continuity = 1×2 double
     0   Inf

isContinuous = logical
   1

containsDecision = logical
   0

rateRowCount = 0
rateBounds = 2×2 double
    -1     1
    -2     2

sourceSummary = "coefficient-backed"
setProhibitedId = 'MATLAB:class:SetProhibited'
```

The rate box is metadata here, so `NumRateRows` stays zero. An assignment to any
property raises MATLAB's private-set error `MATLAB:class:SetProhibited`. Local
values that mix ordinary and rate-vertex rows across cells raise
`pdbase:InvalidCoefficientRows`.

## Example

```matlab
obj = pdbase({[0 1], [10 20], [-2 2]}, [1 1], [1 3 0]);
objectClass = class(obj)
degree = obj.Degree
labels = obj.lbls()
coefficientCount = obj.ncoeff()
```

```text
objectClass = 'pdbase'
degree =
     1     3     0

labels =
     0     0     0
     0     1     0
     0     2     0
     0     3     0
     1     0     0
     1     1     0
     1     2     0
     1     3     0

coefficientCount =
     8
```

The backend stores the full vector. It is linear along the first parameter,
cubic along the second, and constant along the third. The eight labels are
$\prod_{s=1}^{\ell}(m_s+1)=2\cdot4\cdot1$.

## Validation And Limitations

Malformed continuity orders raise `pdbase:InvalidContinuity`.
Grid failures use `pdbase:InvalidGrid` or `pdbase:InvalidGridVector`.
Payload shape, degree, local-tree, coefficient-count, coefficient-payload, and
rate failures use the corresponding `pdbase:Invalid...` identifier. Direct
`pdbase` values are backend containers without modeling features. The derived
classes provide `pdmat`
algebra, `pdvar` decision construction, plotting, comparisons, and LMI assembly.

Strict mode is the default for direct construction and audits every supplied
cell, so malformed later coefficient counts, payloads, or rate-row layouts
raise their `pdbase:Invalid...` identifier. Passing `ValidationMode="fast"`
restores the first-cell check: repeated supplied coefficient structure is
audited only in the first physical cell, and malformed later cells can remain
undetected. Grid, metadata, and option checks are complete in both modes. The public
`pdmat` and `pdvar` constructors default to `"fast"` and apply their documented
validation rules independently of this backend default.

## See Also

[`storage and inspection`](/GriD-LMIA/documents/reference/pdbase/storage-inspection/) ·
[`evaluation and elevation`](/GriD-LMIA/documents/reference/pdbase/evaluation-and-elevation/) ·
[`pdmat constructor`](/GriD-LMIA/documents/reference/pdmat/constructor/) ·
[`pdvar constructor`](/GriD-LMIA/documents/reference/pdvar/constructor/) · [Gridding And Local Coordinates](/GriD-LMIA/documents/math/gridding-and-degree/) · [Bernstein Basis, Continuity, And Storage](/GriD-LMIA/documents/math/bernstein-polynomial/)
