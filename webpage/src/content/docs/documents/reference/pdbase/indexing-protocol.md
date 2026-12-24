---
title: pdbase Indexing Protocol
description: Shared MATLAB end-index, numel, and scalar subscript-dispatch behavior.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/documents/">Documents</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference-index/">Reference</a>
  <span>/</span>
  <a href="/GriD-LMIA/documents/reference/pdbase/">pdbase</a>
  <span>/</span>
  <span>Indexing Protocol</span>
</nav>

## Purpose

The overloads `end`, `numel`, and `numArgumentsFromSubscript` make a gridded object
act as one scalar value that carries a matrix payload, so two-subscript indexing
and dot access resolve consistently.

## Syntax

```matlab
B = A(1:end, end)
B = A(end, 1)
n = numel(A)
n = numel(A, idx1, idx2, ...)
n = numArgumentsFromSubscript(A, S, ctx)
idx = feval("end", A, k, n)
```

## Arguments

- `A` is a `pdbase`, `pdmat`, or `pdvar` object. Parenthesis block indexing itself belongs to `pdmat` and `pdvar`, as described on the [`pdmat`](/GriD-LMIA/documents/reference/pdmat/indexing-and-inspection/) and [`pdvar`](/GriD-LMIA/documents/reference/pdvar/indexing-and-inspection/) indexing pages.
- `k` is the position of the subscript that contains `end`, and `n` is the number of subscripts in the indexing expression. MATLAB supplies both values, so `end` is normally written inside an index.
- `S` and `ctx` are the index structure and indexing context that MATLAB passes to `numArgumentsFromSubscript`. The method ignores both.
- `idx` is the last valid payload subscript for the requested position.

## Description

### <span id="pdbase-end"></span>`end`

For two subscripts, `end` returns the row count at position one and the column
count at position two. Any later position returns one. With a single subscript it
returns `prod(A.MatrixSize)`, although `pdmat` and `pdvar` reject linear indexing
afterward. Indexing applies to the matrix payload and preserves the grid, physical
cells, coefficient labels, and rate rows.

### `numel`

`numel(A)` returns the product of the two payload dimensions. A call with extra
subscript arguments returns one, because MATLAB queries `numel(A,idx...)` while
indexing and the object remains one scalar container.

### <span id="pdbase-numArgumentsFromSubscript"></span>`numArgumentsFromSubscript`

The method always returns `1`, so `A.Degree`, `A.coeffs(1)`, and `A(:,1)` produce
one output even though `numel(A)` can exceed one. MATLAB calls it during
indexing, so you never need to call it yourself.

## Example

The object has two local coefficients of size $2\times3$.

```matlab
A = pdmat({[0 1]}, {[1 2 3; 4 5 6], [10 20 30; 40 50 60]}, Degree=1);
payloadCount = numel(A)
subscriptCount = numel(A, 1, 1)
lastColumn = A(:, end);
lastColumnSize = size(lastColumn)
cornerValue = A(end, end).evaluate(0)
outputCount = numArgumentsFromSubscript(A, substruct(".", "Degree"), [])
degree = A.Degree
rowEnd = feval("end", A, 1, 2)
columnEnd = feval("end", A, 2, 2)
obj = pdbase({[0 1]}, [2 3], 0);
pdbaseCount = numel(obj)
try
    A(end);
catch err
    singleEndId = err.identifier
end
```

```text
payloadCount = 6
subscriptCount = 1
lastColumnSize = 1×2 double
     2     1

cornerValue = 6
outputCount = 1
degree = 1
rowEnd = 2
columnEnd = 3
pdbaseCount = 6
singleEndId = 'pdmat:InvalidSubscript'
```

## Validation And Errors

These three methods raise no package error. A single-subscript index such as
`A(end)` reaches the class-owned subscript check and raises `pdmat:InvalidSubscript`
or `pdvar:InvalidSubscript`, as the last example shows. Malformed matrix subscripts
are validated by the derived `pdmat` or `pdvar` method.

## Limitations

Only two-dimensional matrix-payload indexing is implemented by the derived
classes.

## See Also

[`pdbase shape and storage`](/GriD-LMIA/documents/reference/pdbase/storage-inspection/) ·
[`pdmat indexing`](/GriD-LMIA/documents/reference/pdmat/indexing-and-inspection/) ·
[`pdvar indexing`](/GriD-LMIA/documents/reference/pdvar/indexing-and-inspection/)
