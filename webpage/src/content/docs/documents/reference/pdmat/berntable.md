---
title: pdmat bernTable
description: Return a command-line Bernstein coefficient table for pdmat.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/documents/">Documents</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference-index/">Reference</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference/pdmat/">pdmat</a>
  <span>/</span>
  <span>bernTable</span>
</nav>

Cell indices, local labels, and degree symbols follow the
[global notation](/GriD-LMIA/documents/math/notation/#bernstein-labels-and-degrees).

## Purpose

Inspect coefficient-backed `pdmat` local Bernstein data as a MATLAB table.

## Syntax

```matlab
T = bernTable(A)
T = bernTable(A, cellSubs)
T = bernTable(A, "oneLine")
T = bernTable(A, cellSubs, "oneLine")
```

## Arguments

| Argument | Description |
| :--- | :--- |
| `A` | A coefficient-backed `pdmat` object. |
| `cellSubs` | Nonempty numeric or cell-array matrix with one finite-real integer physical-cell subscript per row and one column per parameter. Cell-array entries are numeric scalars. Omit it to inspect every cell. |
| `"oneLine"` | Compact mode that returns one row per selected physical cell and active rate vertex with a readable Bernstein expression. |

## Output

`T` is a MATLAB table with variables:

| Variable | Meaning |
| :--- | :--- |
| `TermIndex` | Row number in the expanded coefficient table. |
| `CellSubscript` | Physical cell subscript. |
| `CoeffSubscript` | Expanded coefficient-grid subscript. |
| `LocalIndex` | Local Bernstein label. |
| `Basis` | Local basis factor text. |
| `IsPhysicalNode` | Whether the coefficient lies on a physical grid node. |
| `Value` | Stored numeric matrix coefficient. |

For explicit rate rows, the full table additionally contains
`RateVertexIndex` and `RateVertex`. Their order is
`helper.combRows(num2cell(A.RateBounds,2).')`.

Public formulas use the forward coordinate
$\alpha=(\rho-\rho_1^{(c)})/(\rho_1^{(c+1)}-\rho_1^{(c)})$ and the normalized factors

$$
\vect m=(m_1).
$$

$$
B_{i_1}^{m_1}(\alpha)=\binom{m_1}{i_1}(1-\alpha)^{m_1-i_1}\alpha^{i_1}.
$$

The diagnostic prints the coordinate as `α`. Its rows are
`(1-α)^2`, `2(1-α)α`, and `α^2` in forward-coordinate order.
For multiple parameters, the basis text is the tensor product of the
corresponding one-parameter factors.

## Examples

### Compact Expression For One Cell

Use `"oneLine"` when the goal is to see the Bernstein expression in place of
the full metadata table.

```matlab
A = pdmat({[0 0.2 1]}, {[0 1], [1 1], [1 2]}, Degree=1);
T = bernTable(A, "oneLine");
disp(T)
```

```text
    CellSubscript          Expression
    _____________    _______________________

        {[1]}        "(1-α)*[0 1] + α*[1 1]"
        {[2]}        "(1-α)*[1 1] + α*[1 2]"
```

The compact expression is useful for quick coefficient checks in the MATLAB
Command Window and reads directly in the public forward coordinate.

### Full Degree-Two Metadata

```matlab
A = pdmat({[0 1]}, {1, 2, 3}, Degree=2);
T = bernTable(A);
disp(T)
```

```text
    TermIndex    CellSubscript    CoeffSubscript    LocalIndex      Basis      IsPhysicalNode    Value
    _________    _____________    ______________    __________    _________    ______________    _____

        1            {[1]}            {[1]}           {[0]}       "(1-α)^2"        true          {[1]}
        2            {[1]}            {[2]}           {[1]}       "2(1-α)α"        false         {[2]}
        3            {[1]}            {[3]}           {[2]}       "α^2"            true          {[3]}
```

For degree two, the middle row holds the middle Bernstein coefficient of the
single physical cell. The other two rows lie at grid nodes.

### Tensor-Grid Label Order

```matlab
A = pdmat({[0 1], [10 20]}, {1, 3; 5, 7}, Degree=[1 1]);
T = bernTable(A, [1 1]);
T(:, ["TermIndex", "LocalIndex", "Value"])
```

```text
ans =
  4x3 table

    TermIndex    LocalIndex    Value
    _________    __________    _____

        1         {[0 0]}      {[1]}
        2         {[0 1]}      {[3]}
        3         {[1 0]}      {[5]}
        4         {[1 1]}      {[7]}
```

The tensor-grid order matches `A.lbls()` and is the same order used by
coefficient algebra and `pdlmi` assembly.

### Explicit Rate Rows

```matlab
A = pdmat([0 1], {{1, 3; 10, 14}}, ...
    Degree=1, RateBounds=[-1 2]);
T = bernTable(A, "oneLine");
disp("vertexIndices =")
disp(T.RateVertexIndex)
disp("rateVertices =")
disp(vertcat(T.RateVertex{:}))
disp("expressionCount =")
disp(height(T))
```

```text
vertexIndices =
     1
     2

rateVertices =
    -1
     2

expressionCount =
     2
```

## Validation And Errors

- Function-only objects, which have no Bernstein coefficient evidence, raise `pdmat:FunctionOnlyBernsteinTable` when calling `bernTable`. Backend degree elevation instead raises `pdbase:MissingCoefficientEvidence`.
- Invalid cell subscripts raise `pdbase:InvalidCellSubs`.
- Unknown display modes, such as `"wide"`, raise `pdmat:InvalidBernsteinTableInput`.

## Multiple Physical Cells

Rows select complete physical-cell blocks in the requested order. When a selector row is repeated, only its first occurrence is kept. These selectors combine with `"oneLine"`, which emits one expression per selected cell and stored rate vertex. The `coeffs` accessor still selects one physical cell.

```matlab
A1 = pdmat([0 1 3], @(x) 1+x, Degree=1);
A2 = pdmat({[0 1 3],[-2 0 4]}, @(x,y) x+y, Degree=[1 1]);
T1 = bernTable(A1, [2;1;2], "oneLine");
T2 = bernTable(A2, [2 1;1 2;2 1]);
T3 = bernTable(A2, {2,1;1,2;2,1});
assert(isequal(T2,T3))
```

Empty, fractional, nonfinite, complex, out-of-bounds, or wrong-width selectors are rejected. Supplying more than one selector argument is also invalid.

## See Also

[`pdmat constructor`](/GriD-LMIA/documents/reference/pdmat/constructor/) ·
[`rhodiff`](/GriD-LMIA/documents/reference/pdmat/rhodiff/) ·
[`plot`](/GriD-LMIA/documents/reference/pdmat/plot/) · [Local Coordinates And The Tensor Representation](/GriD-LMIA/documents/math/bernstein-polynomial/#local-coordinates-and-the-tensor-representation)
