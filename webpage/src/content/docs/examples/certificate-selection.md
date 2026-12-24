---
title: Compare The Six Certificates
description: Two positive polynomials show what a stronger certificate proves and what it costs, followed by the state that each selector stores.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/examples/">Examples</a>
  <span>/</span>
  <span>Compare The Six Certificates</span>
</nav>

A **certificate** is a finite list of constraints that proves an inequality at every
parameter value. The package offers six, and this page runs them on polynomials whose
true minimum is known, so you can see how much each one proves. The
[primer](/GriD-LMIA/documents/math/primer/#bernstein-coefficients) explains the words
coefficient and degree.

The outputs come from MATLAB R2026b with YALMIP 20250626 and MOSEK. For another solver,
replace the name `'mosek'`.

## Lower Bound Of A Quadratic

**Question.** How far above zero does $a(\rho)=\rho^2-\rho+0.35$ stay on $[0,1]$?

By hand, $a=(\rho-\tfrac12)^2+0.10$, so the true minimum is $0.10$.

**Model.** Find the largest constant $t$ for which the solver can prove
$a(\rho)-t\ge0$ on the whole interval. Every certificate returns a valid lower bound, and
a stronger certificate returns one that is at least as large.

**Code.** The bound enters as a `pdvar` of degree zero, because subtracting a plain
`sdpvar` from a `pdmat` raises an error.

```matlab
yalmip('clear')
a = pdmat([0 1], @(rho) rho.^2 - rho + 0.35, Degree=2);
coefficients = cell2mat(a.coeffs(1))

T = pdvar(1, [0 1], Degree=0);     % an unknown constant function
t = T.LocalValues{1}{1};           % its only YALMIP variable
C = a - T >= 0;

tests = {C, C.usePolya(1), C.usePolya(4), C.usePutinar(), ...
    C.useSpPut(), C.useSpBox(), C.useFullBox()};
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
bound = zeros(numel(tests), 1);
for k = 1:numel(tests)
    sol = optimize(toYalmip(tests{k}), -t, opts);
    assert(sol.problem == 0, sol.info)
    bound(k) = round(value(t), 4);
end
certificate = ["Direct"; "Polya, d = 1"; "Polya, d = 4"; "Putinar"; ...
    "SparsePutinar"; "SparseFullBox"; "FullBox"];
results = table(certificate, bound)
```

```text
coefficients =
    0.3500   -0.1500    0.3500

results =
  7×2 table
      certificate      bound
    _______________    ______

    "Direct"            -0.15
    "Polya, d = 1"     0.0167
    "Polya, d = 4"       0.05
    "Putinar"             0.1
    "SparsePutinar"       0.1
    "SparseFullBox"       0.1
    "FullBox"             0.1
```

<figure class="diagram-frame plot-figure">
<div class="plot-figure__card">
<img src="/GriD-LMIA/plots/example-lower-bound.png" width="1179" height="682" loading="lazy" alt="The parabola a over rho from 0 to 1, with value 0.35 at both ends and minimum 0.1 at 0.5. Horizontal lines mark the proved lower bounds: Putinar 0.1 touches the curve, Pólya with d=4 gives 0.05, Pólya with d=1 gives 0.0167, and Direct gives -0.15. The middle coefficient lies on the Direct line." />
</div>
<figcaption>

The squares are the three coefficients of $a$, and the Direct bound equals the smallest
one. The Pólya bound comes closer to the curve as its degree increment $d$ grows, and the
Putinar bound touches it.
[Open the plot in full size](/GriD-LMIA/plots/example-lower-bound.png).

</figcaption>
</figure>

**Meaning.** Each bound has a simple explanation:

- **Direct** requires every coefficient of $a-t$ to be nonnegative, so its bound is the
  smallest coefficient, $-0.15$.
- **Pólya** first rewrites $a$ with $d$ extra degrees. For $d=1$ the coefficients are
  $(0.35,\tfrac1{60},\tfrac1{60},0.35)$, and $\tfrac1{60}\approx0.0167$ is the bound.
- **Putinar** and the other three write $a-t$ with squares, as in a sum-of-squares
  program. For one parameter and degree two, all four reach the true minimum.

The bound $-0.15$ is correct but weak, because it does not settle the sign of $a$ although
$a$ is positive. When one certificate fails, a stronger one may still succeed.

<span id="six-selectors-on-one-residual"></span>

## Six Certificates On A Quartic

**Question.** What does a stronger certificate buy, and what does it cost?

**Model.** The four sum-of-squares certificates agree on a quadratic, so take a quartic
that separates them. With $s=\rho(1-\rho)$, let

$$
p(\rho)=1-8s+22s^2,\qquad \rho\in[0,1].
$$

Its coefficients are $(1,-1,2,-1,1)$, and its minimum is $\tfrac3{11}\approx0.2727$,
reached where $s=\tfrac2{11}$. Again maximize $t$ subject to $p-t\ge0$.

**Code.** This listing enters the coefficients directly.

```matlab
yalmip('clear')
p = pdmat([0 1], {1, -1, 2, -1, 1}, Degree=4);
T = pdvar(1, [0 1], Degree=0);
t = T.LocalValues{1}{1};
C = p - T >= 0;
tests = {C, C.usePolya(1), C.useSpPut(2, 2), C.useSpBox(2, 2), ...
    C.usePutinar(), C.useFullBox()};
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
bound = zeros(numel(tests), 1);
constraints = zeros(numel(tests), 1);
for k = 1:numel(tests)
    sol = optimize(toYalmip(tests{k}), -t, opts);
    assert(sol.problem == 0, sol.info)
    bound(k) = round(value(t), 4);
    constraints(k) = numel(tests{k}.Constraints);
end
certificate = ["Direct"; "Polya"; "SparsePutinar"; "SparseFullBox"; ...
    "Putinar"; "FullBox"];
results = table(certificate, constraints, bound)
```

```text
results =
  6×3 table
      certificate      constraints    bound
    _______________    ___________    ______

    "Direct"                5             -1
    "Polya"                 6           -0.6
    "SparsePutinar"         8         0.1168
    "SparseFullBox"         8         0.1168
    "Putinar"               7         0.2727
    "FullBox"               7         0.2727
```

**Meaning.** Larger PSD blocks prove a better bound:

| Certificate | PSD blocks | Equalities | Bound |
| :--- | :--- | ---: | ---: |
| Direct | five $1\times1$ | 0 | $-1.0000$ |
| Pólya | six $1\times1$ | 0 | $-0.6000$ |
| SparsePutinar | three $2\times2$ | 5 | $0.1168$ |
| SparseFullBox | three $2\times2$ | 5 | $0.1168$ |
| Putinar | $3\times3$ and $2\times2$ | 5 | $0.2727$ |
| FullBox | $3\times3$ and $2\times2$ | 5 | $0.2727$ |

For an $n\times n$ residual every block side is multiplied by $n$. You can check every
bound except the sparse one by hand:

- **Direct** returns the smallest coefficient, $-1$.
- **Pólya** averages neighboring coefficients. The second of the six new ones is
  $\tfrac15\cdot1+\tfrac45\cdot(-1)=-0.6$, the smallest value
  among them and hence the bound.
- **Putinar and FullBox** return the true minimum, because with one parameter they build
  the same certificate, and it is
  [exact](/GriD-LMIA/documents/math/finite-certificates/markov-lukacs-and-putinar/#why-the-one-parameter-forms-are-exact).
  From two parameters on, the two certificates differ.
- **The sparse pair** replaces the $3\times3$ block by overlapping $2\times2$ blocks and
  returns a bound in between. The first selector argument is the window width.

**For a new problem,** start with Direct. With one parameter, compare it once with
Putinar: the gap between the two objectives is the price of the Direct test. With several
parameters, follow the list in
[Which Certificate Next](/GriD-LMIA/documents/math/sos-certificates/#which-certificate-next).

## Check A Selection Before Solving

The rest of this page is for readers who want to verify what a selector builds. These
listings require YALMIP but no solver, so their outputs are the same on every machine. They show the
size and class of a result, such as `1×2 double`, as the MATLAB Live Editor does. The
Command Window prints the same values under the name alone.

<span id="anisotropic-polya-elevation"></span>

### Anisotropic Pólya Elevation

The Pólya increment may differ by direction. This listing raises only the second one.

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

The three original labels become six. The zero in `Pa.Degree` keeps the decision constant
in the second parameter, while `PolyaDegree` changes only the certificate.

### Default, Higher-Order, And Replacement States

The state rows show the selector flag, the order, and the number of stored constraints.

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

For this degree-two residual, Putinar and FullBox use two PSD Gram blocks and three
coefficient identities. FullBox order two needs five identities. Selecting FullBox from
the Pólya object clears the Pólya state, and selecting Putinar from the FullBox object
clears the FullBox state. The object `direct` stays unchanged.

### Sparse Certificates And Canonical Endpoints

The window width moves a sparse certificate between Direct and FullBox.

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

Width two stores three PSD blocks and five identities. Width one rebuilds Direct with five
coefficient constraints, while width three spans the whole order-two basis and rebuilds
FullBox.
Every selector is value-semantic: it returns a new object, built from the residual that
the original stores.

### Return To Direct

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

`useDirect` restores the three coefficient conditions of `direct`. The object `relaxed`
keeps its five entries.

## Solver And Equality Boundaries

Read a solution only after `sol.problem == 0`. A failed solve at a fixed grid, degree, and certificate order
is inconclusive for the original inequality, and
[the next page](/GriD-LMIA/examples/solver-smoke/#the-solver-reports-infeasible-what-now)
shows how to find the cause. Equality constraints accept Direct only. A strict inequality
needs an explicit margin in the residual.

## See Also

[Prove Stability, Bound A Gain, Design A Controller](/GriD-LMIA/examples/solver-smoke/) ·
[Certificate Map And Selection Guide](/GriD-LMIA/documents/math/sos-certificates/) ·
[Direct And Pólya](/GriD-LMIA/documents/math/finite-certificates/direct-and-polya/) ·
[`useDirect`](/GriD-LMIA/documents/reference/pdlmi/usedirect/) ·
[`usePolya`](/GriD-LMIA/documents/reference/pdlmi/usepolya/) ·
[`usePutinar`](/GriD-LMIA/documents/reference/pdlmi/useputinar/) ·
[`useSpPut`](/GriD-LMIA/documents/reference/pdlmi/usespput/) ·
[`useSpBox`](/GriD-LMIA/documents/reference/pdlmi/usespbox/) ·
[`useFullBox`](/GriD-LMIA/documents/reference/pdlmi/usefullbox/) ·
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/) ·
[`value`](/GriD-LMIA/documents/reference/pdvar/value/)
