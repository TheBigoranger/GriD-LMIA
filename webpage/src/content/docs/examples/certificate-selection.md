---
title: Deterministic Certificate Selection
description: Compare Direct, Pólya, Putinar, SparsePutinar, SparseFullBox, and FullBox assembly before solver execution.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/examples/">Examples</a>
  <span>/</span>
  <span>Deterministic Certificate Selection</span>
</nav>

This workflow selects each implemented certificate family before any
optimization solve. The states and counts follow the public assembly contract
and remain independent of session-local YALMIP variable identifiers.

<span id="anisotropic-polya-elevation"></span>

## Anisotropic Pólya Elevation

```matlab
yalmip('clear')
Pa = pdvar(1, {[0 1], [10 20]}, Degree=[2 0]);
directA = Pa >= 0;
polyaA = directA.usePolya([0 1]);
decisionDegree = Pa.Degree
polyaIncrement = polyaA.PolyaDegree
elevatedDegree = polyaA.Residual.Degree + polyaA.PolyaDegree
constraintCount = numel(polyaA.Constraints)
```

```text
decisionDegree = 1×2 double
     2     0

polyaIncrement = 1×2 double
     0     1

elevatedDegree = 1×2 double
     2     1

constraintCount = 6
```

The decision has three original labels and six labels after direction-wise
elevation. The zero second component of `Pa.Degree` keeps the decision constant
in that parameter, while `PolyaDegree=[0 1]` changes only the certificate
representation.

## Default, Higher-Order, And Replacement States

```matlab
yalmip('clear')
P = pdvar(1, {[0 1]}, Degree=2);
direct = P >= 0;
putinarDefault = direct.usePutinar();
boxDefault = direct.useFullBox();
boxHigher = boxDefault.useFullBox(2);
polya = direct.usePolya(1);
boxFromPolya = polya.useFullBox();
putinarFromBox = boxHigher.usePutinar();
Fbox = toYalmip(boxDefault);

directState = [direct.UseFullBoxPreorder, direct.FullBoxOrder, ...
    numel(direct.Constraints)]
defaultState = [boxDefault.UseFullBoxPreorder, boxDefault.FullBoxOrder, ...
    numel(boxDefault.Constraints)]
putinarState = [putinarDefault.UsePutinar, putinarDefault.PutinarOrder, ...
    numel(putinarDefault.Constraints)]
higherState = [boxHigher.FullBoxOrder, numel(boxHigher.Constraints)]
replacementState = [boxFromPolya.UsePolya, ...
    boxFromPolya.UseFullBoxPreorder, boxFromPolya.FullBoxOrder]
putinarReplacementState = [putinarFromBox.UsePutinar, ...
    putinarFromBox.UseFullBoxPreorder, putinarFromBox.PutinarOrder]
exportedConstraintCount = length(Fbox)
```

```text
directState = 1×3 double
     0     0     3
defaultState = 1×3 double
     1     1     5
putinarState = 1×3 double
     1     1     5
higherState = 1×2 double
     2     7
replacementState = 1×3 double
     0     1     1
putinarReplacementState = 1×3 double
     1     0     1
exportedConstraintCount = 5
```

For the degree-two residual, the default Putinar and FullBox states use two
PSD Gram blocks followed by three exact coefficient identities. FullBox order
two uses two PSD blocks followed by five identities. Selecting FullBox from the
Pólya wrapper clears the Pólya state, while selecting Putinar from the higher
FullBox wrapper clears the full-box state. The original `direct` object remains
unchanged.

## Sparse Certificates And Canonical Endpoints

```matlab
yalmip('clear')
P4 = pdvar(1, {[0 1]}, Degree=4);
direct4 = P4 >= 0;
sparsePutinar4 = direct4.useSpPut(2, 2);
sparse4 = direct4.useSpBox(2, 2);
direct4Endpoint = sparse4.useSpBox(1, 2);
full4Endpoint = sparse4.useSpBox(3, 2);
sparsePutinar4State = [sparsePutinar4.UseSparsePutinar, ...
    sparsePutinar4.SparsePutinarOrder, sparsePutinar4.CliqueSize, ...
    numel(sparsePutinar4.Constraints)]
sparse4State = [sparse4.UseSparseFullBoxPreorder, ...
    sparse4.SparseFullBoxOrder, sparse4.BandWidth, ...
    numel(sparse4.Constraints)]
direct4State = [direct4Endpoint.UseSparseFullBoxPreorder, ...
    direct4Endpoint.UseFullBoxPreorder, ...
    numel(direct4Endpoint.Constraints)]
full4State = [full4Endpoint.UseSparseFullBoxPreorder, ...
    full4Endpoint.UseFullBoxPreorder, full4Endpoint.FullBoxOrder, ...
    numel(full4Endpoint.Constraints)]
```

```text
sparsePutinar4State = 1×4 double
     1     2     2     8
sparse4State = 1×4 double
     1     2     2     8
direct4State = 1×3 double
     0     0     5
full4State = 1×4 double
     0     1     2     7
```

The two intermediate sparse wrappers each store three PSD blocks followed by
five identities, although they use distinct sliding tensor-window bases.
SparseFullBox width one rebuilds Direct state with five coefficient constraints.
Width three spans the order-two basis and rebuilds FullBox state with two dense
PSD blocks followed by the same five identities. Every selector is
value-semantic and rebuilds from the stored original residual.

## Return To Direct

```matlab
yalmip('clear')
P = pdvar(1, {[0 1]}, Degree=2);
direct = P >= 0;
relaxed = direct.useFullBox();
restored = relaxed.useDirect();
relaxedState = [relaxed.UseFullBoxPreorder, relaxed.FullBoxOrder, ...
    numel(relaxed.Constraints)]
restoredState = [restored.UseFullBoxPreorder, restored.FullBoxOrder, ...
    numel(restored.Constraints)]
```

```text
relaxedState = 1×3 double
     1     1     5

restoredState = 1×3 double
     0     0     3
```

`useDirect` rebuilds from the stored residual, so the restored wrapper stores the
same three coefficient conditions as `direct`. The relaxed wrapper keeps its own
five entries.

## Six Selectors On One Residual

This example builds one known function with the [`pdmat` constructor](/GriD-LMIA/documents/reference/pdmat/constructor/) and one decision function with the [`pdvar` constructor](/GriD-LMIA/documents/reference/pdvar/constructor/) on a single
cell, compares them with [`pdvar` comparisons](/GriD-LMIA/documents/reference/pdvar/comparisons/), applies each of the six certificate selectors, solves every
model, and recovers the solved decision with [`value`](/GriD-LMIA/documents/reference/pdvar/value/). The listing reads the solver tag that
[`install_pd_lmi`](/GriD-LMIA/documents/getting-started/installation/) records. In our session the installer selected MOSEK, and the
listing used `report.Solver = 'mosek'` in place of the installer call.

```matlab
yalmip('clear')
grid = {[0 1]};
a = pdmat(grid, @(rho) 1 + rho, Degree=1);
P = pdvar(1, grid, Degree=2);
C = P - a >= 0.1;
C1 = C.useDirect();
C2 = C.usePolya();
C3 = C.usePutinar();
C4 = C.useSpPut();
C5 = C.useSpBox();
C6 = C.useFullBox();
certificates = {C1, C2, C3, C4, C5, C6};
constraintCounts = cellfun(@(c) numel(c.Constraints), certificates)

opts = sdpsettings('solver', report.Solver, 'verbose', 0);
problemCodes = zeros(1, numel(certificates));
for k = 1:numel(certificates)
    sol = optimize(toYalmip(certificates{k}), [], opts);
    problemCodes(k) = sol.problem;
end
problemCodes
solvedP = value(P);
solvedClass = class(solvedP)
```

```text
constraintCounts = 1×6 double
     3     4     5     5     5     5

problemCodes = 1×6 double
     0     0     0     0     0     0

solvedClass = 'pdmat'
```

Choosing $P=a+0.2$ gives the constant residual $0.1$, which every selector
certifies, so each solve returns problem code `0`. A nonzero code needs
`yalmiperror`, which separates infeasibility from numerical failure. Each selector
rebuilds its constraints from the original residual, so the six objects are
independent. The Direct certificate stores 3 entries, one for each of the three
degree-two labels. Pólya adds one degree and stores 4. Each Gram family stores two
PSD blocks and three identities.

A rate-dependent scalar residual on two cells, with the rate term from [`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/), shows the same counts with rate rows.
The comparison creates a Direct wrapper with 12 entries, which are 2 cells times 2
rate rows times 3 local labels.

```matlab
yalmip('clear')
grid = {[0 0.5 1]};
rateBounds = [-0.2 0.2];

a = pdmat(grid, @(rho) 1 + rho + rho.^2, ...
    Degree=2, RateBounds=rateBounds);
P = pdvar(1, grid, Degree=2, RateBounds=rateBounds);
dP = rhodiff(P);

residual = P - 0.1 * dP - a;
certificate = residual >= 1e-6;
constraintCount = numel(certificate.Constraints)
F = certificate.toYalmip();
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
sol = optimize(F, [], opts);
status = sol.problem
assert(status == 0, sol.info)
solvedP = value(P);

cDirect = certificate.useDirect();
cPolya = certificate.usePolya();
cPutinar = certificate.usePutinar();
cSpPut = certificate.useSpPut();
cSpBox = certificate.useSpBox();
cFullBox = certificate.useFullBox();
selectorCounts = [numel(cDirect.Constraints), numel(cPolya.Constraints), ...
    numel(cPutinar.Constraints), numel(cSpPut.Constraints), ...
    numel(cSpBox.Constraints), numel(cFullBox.Constraints)]
```

```text
constraintCount = 12
status = 0
selectorCounts = 1×6 double
    12    16    20    20    20    20
```

The Pólya selector stores $2\cdot2\cdot4=16$ entries. The four Gram families store
two PSD blocks and three identities in each of the four cell and rate-row pairs,
hence 20 entries each. Recovery of `solvedP` requires `sol.problem == 0`.

## Solver And Equality Boundaries

`toYalmip` completes GriD-LMIA assembly, while YALMIP owns solver execution.
Read recovered decisions or objectives only after `sol.problem == 0`. A failed
solve at a fixed certificate order remains inconclusive for the continuous
inequality. Equality wrappers use Direct assembly, and every strict theoretical
margin must appear explicitly in the residual.

## See Also

[`useDirect`](/GriD-LMIA/documents/reference/pdlmi/usedirect/) ·
[`usePolya`](/GriD-LMIA/documents/reference/pdlmi/usepolya/) ·
[`usePutinar`](/GriD-LMIA/documents/reference/pdlmi/useputinar/) ·
[`useSpPut`](/GriD-LMIA/documents/reference/pdlmi/usespput/) ·
[`useSpBox`](/GriD-LMIA/documents/reference/pdlmi/usespbox/) ·
[`useFullBox`](/GriD-LMIA/documents/reference/pdlmi/usefullbox/) ·
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/) ·
[Solver Smoke Cases](/GriD-LMIA/examples/solver-smoke/) · [`pdvar` comparisons](/GriD-LMIA/documents/reference/pdvar/comparisons/) · [`value`](/GriD-LMIA/documents/reference/pdvar/value/) · [`install_pd_lmi`](/GriD-LMIA/documents/getting-started/installation/) · [Certificate Map And Selection Guide](/GriD-LMIA/documents/math/sos-certificates/) · [Direct And Pólya](/GriD-LMIA/documents/math/finite-certificates/direct-and-polya/)
