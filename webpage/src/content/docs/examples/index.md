---
title: Examples
description: Runnable models from a first polynomial to gain-scheduled control, each with its question, code, output, and meaning.
---

<nav class="manual-trail"><a href="/GriD-LMIA/">Welcome</a><span>/</span><span>Examples</span></nav>

Each example starts from a question, shows the model, and ends with a number or a picture
and its meaning. Read the first seven in order, because they go from easy to hard. New to
splines and Bernstein coefficients? Start with the
[primer](/GriD-LMIA/documents/math/primer/).

| Example | Question it answers | Result |
| :--- | :--- | :--- |
| [First calls](#first-calls) | How do I enter a function, and what does the package store? | Five short listings |
| [Lower bound](/GriD-LMIA/examples/certificate-selection/#lower-bound-of-a-quadratic) | How far above zero does a polynomial stay? | 0.10, the true minimum |
| [Six certificates](/GriD-LMIA/examples/certificate-selection/#six-certificates-on-a-quartic) | What does a stronger certificate buy, and what does it cost? | The bound moves from −1 to 0.27 |
| [Lyapunov matrix](/GriD-LMIA/examples/solver-smoke/#one-lyapunov-matrix-or-a-family) | Is the plant stable for every fixed parameter value? | A constant $P$ is infeasible, a linear one works |
| [Gain bound](/GriD-LMIA/examples/solver-smoke/#how-much-can-the-plant-amplify-a-disturbance) | How much can the plant amplify a disturbance? | $\gamma=6.80$, improved to $5.77$ |
| [Failed solve](/GriD-LMIA/examples/solver-smoke/#the-solver-reports-infeasible-what-now) | The solver reports infeasible. What now? | Three steps that find the cause |
| [State feedback](/GriD-LMIA/examples/solver-smoke/#which-feedback-gain-suits-each-parameter-value) | Which feedback gain suits each parameter value? | 25 percent lower guaranteed cost |
| [Published results](#published-results) | Does the package reproduce the literature? | Five scripts, all match |

<span id="scalar-pdmat"></span>

## First Calls

These listings need MATLAB and YALMIP, while the later examples also need a solver.
Two of them reuse the functions of the primer on the two cells $[0,\tfrac12]$ and
$[\tfrac12,1]$: the first listing stores the decay rate $a=1+\rho$, and the last one adds the
weight $q=1+4\rho(1-\rho)$.

<span id="known-scalar-data"></span>

### A Known Function

**Question.** How do I enter $a(\rho)=1+\rho$, and what is stored?

```matlab
grid = [0 0.5 1];
a = pdmat(grid, @(rho) 1 + rho, Degree=1);
valueAtQuarter = a.evaluate(0.25)
firstCell = cell2mat(a.coeffs(1))
secondCell = cell2mat(a.coeffs(2))
```

```text
valueAtQuarter =
    1.2500

firstCell =
    1.0000    1.5000

secondCell =
    1.5000    2.0000
```

**Meaning.** [`pdmat`](/GriD-LMIA/documents/reference/pdmat/constructor/) stores two
coefficients per cell, and for degree one they are the values at the two ends of the cell.
The last coefficient of cell 1 equals the first one of cell 2, so the function is continuous.
[`evaluate`](/GriD-LMIA/documents/reference/pdmat/evaluate/) returns $1+0.25$.

<span id="known-matrix-data"></span>
<span id="tensor-grid-pdmat"></span>

### A Function Of Two Parameters

**Question.** In which order are the coefficients of a two-parameter function stored?

```matlab
A = pdmat({[0 1], [10 20]}, {1, 3; 5, 7}, Degree=[1 1]);
labels = A.lbls()
coefficients = cell2mat(A.coeffs([1 1]))
corner = A.evaluate([1 10])
```

```text
labels =
     0     0
     0     1
     1     0
     1     1

coefficients =
     1     3     5     7

corner =
     5
```

**Meaning.** The grid is a cell array with one vector per parameter, and `Degree` has one
entry per parameter. Row $(i_1,i_2)$ of
[`lbls`](/GriD-LMIA/documents/reference/pdmat/storage-and-elevation/#pdmat-lbls) labels one
coefficient, and the last label changes fastest. Label $(1,0)$ is the corner
$\rho=(1,10)$, where the value is 5.

<span id="function-backed-pdmat"></span>

### A Function Beyond Polynomials

**Question.** What happens to $\sin\rho$?

```matlab
F = pdmat([0 pi], @(rho) sin(rho));
peak = F.evaluate(pi/2)
```

```text
peak =
     1
```

**Meaning.** When you omit `Degree`, the object keeps the exact function handle for
evaluation and plotting. To use the function in an inequality, choose a `Degree`. See
[function-backed construction](/GriD-LMIA/documents/reference/pdmat/constructor/).

<span id="rate-derivative"></span>
<span id="pdvar-and-rhodiff"></span>

### An Unknown Function And Its Derivative

**Question.** How does $\dot P=P'(\rho)\,\dot\rho$ enter the code when $\dot\rho$ is only
known to lie in $[-0.1,0.1]$?

```matlab
yalmip('clear')
grid = [0 0.5 1];
P = pdvar(1, grid, Degree=1, RateBounds=[-0.1 0.1]);
D = rhodiff(P);
rateRows = D.NumRateRows
left = P.coeffs(1);
right = P.coeffs(2);
unknowns = numel(getvariables([left{:}, right{:}]))
```

```text
rateRows =
     2

unknowns =
     3
```

**Meaning.** [`pdvar`](/GriD-LMIA/documents/reference/pdvar/constructor/) creates an unknown
function. Its two linear pieces share the value at $\tfrac12$, which leaves three unknown
numbers. Because $\dot P$ is linear in $\dot\rho$,
[`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/) stores two rows, one for each end
of the rate interval.

<span id="direct-constraint"></span>
<span id="pdlmitoyalmip"></span>

### An Inequality For Every Parameter Value

**Question.** What does YALMIP receive when I write $2aP-q\ge0$?

```matlab
yalmip('clear')
grid = [0 0.5 1];
a = pdmat(grid, @(rho) 1 + rho, Degree=1);
q = pdmat(grid, @(rho) 1 + 4*rho.*(1 - rho), Degree=2);
P = pdvar(1, grid, Degree=1);
C = 2*a*P - q >= 0;
F = toYalmip(C);
numberOfConstraints = length(F)
```

```text
numberOfConstraints =
     6
```

**Meaning.** The product $aP$ has degree two, so each of the two cells has three
coefficients. The comparison requires all six to be nonnegative, which proves the inequality at
every $\rho$. This is the
[Direct](/GriD-LMIA/documents/math/finite-certificates/direct-and-polya/) certificate.
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/) returns ordinary YALMIP
constraints for `optimize(F, objective, options)`.

<span id="source-grounded-reproduction-catalog"></span>

## Published Results

The public folder [`example/`](https://github.com/TheBigoranger/GriD-LMIA/tree/main/example)
contains five scripts that reproduce published results and compare them with the source. The
installer does not add this folder to the path, so run a script by its full name, one at a time:

```matlab
exampleDir = fullfile(fileparts(which('install_pd_lmi')), 'example');
run(fullfile(exampleDir, 'continuous_time_robust_stability.m'))
```

Each of the five scripts uses one cell per parameter. The solver and the main settings are
variables near the top of the file, and the opening comments name the source. The listings
below are excerpts that show the modeling core, so run the full script to get the printed
output.

<span id="captured-transcripts"></span>

### One Quadratic Function For An Uncertain Plant

**Question.** Does one function $x^\top Px$ prove stability of
$\dot x=(A_0+\delta A_1)x$ for every $\delta\in[-0.1,0.1]$?

**Model.** The plant matrices are

$$
A_0=\Biggl[\begin{matrix}-3&0&1\\0&-3&0\\1&0&-4\end{matrix}\Biggr],\quad
A_1=\Biggl[\begin{matrix}1&0&1\\0&-1&0\\0&1&1\end{matrix}\Biggr].
$$

Scaling $P$ scales the inequality, so the script fixes $\operatorname{tr}P=1$ and maximizes
a common margin $\eta$. If the optimum is positive, the answer is yes.

**Code.** [`continuous_time_robust_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/continuous_time_robust_stability.m), from Duan and Yu
(2013), Example 4.9. The script uses a constant $P$, Direct, and SDPT3.

```matlab
% excerpt of continuous_time_robust_stability.m
grid = {deltaBounds};
A = pdmat(grid, @(delta1) A0 + delta1 * A1, Degree=1);
P = pdvar(3, grid, 'symmetric', Degree=0);
eta = sdpvar(1, 1);
stability = A' * P + P * A <= -eta * eye(3);
positive = P >= eta * eye(3);
pCoeff = P.coeffs(1);
F = [stability, positive, trace(pCoeff{1}) == 1];
diagnostic = optimize(F, -eta, opts);
```

```text
Yu and Duan 2013, Example 4.9
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=solved
  elapsed=0.848 s, optimized margin=0.333333, min residual=-1.08e-07
  printed-P minimum endpoint margin=0.152614, source check=1
```

**Meaning.** The margin is positive, so the system is stable for every $\delta$ in the
interval. A constant $P$ also covers a $\delta$ that varies in time at any speed. The value
$\tfrac13$ is the largest that $P\succeq\eta I$ and $\operatorname{tr}P=1$ allow for a
$3\times3$ matrix. It forces $P=\tfrac13I$, so even $V=x^\top x$ works here.

### An Uncertain Sampled System

**Question.** Is $x_{k+1}=A(\rho)x_k$ stable for every fixed $\rho\in[0,1]$ when $A$ moves
on the segment between two matrices?

**Model.** The condition $A^\top PA-P\prec0$ contains $A$ twice, while its Schur form
contains $A$ only once in each product. The script again maximizes the margin $\eta$:

$$
\begin{gathered}
A(\rho)=(1-\rho)\begin{bmatrix}0.1&0.9\\0&0.1\end{bmatrix}
+\rho\begin{bmatrix}0.5&0\\1&0.5\end{bmatrix},\\
\begin{bmatrix}P&A^\top P\\PA&P\end{bmatrix}\succeq\eta I.
\end{gathered}
$$

**Code.** [`discrete_time_robust_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/discrete_time_robust_stability.m), from the
[ROLMIP manual](https://rolmip.github.io/), Section 7.1. The script uses a linear $P$, Direct, and SeDuMi.

```matlab
% excerpt of discrete_time_robust_stability.m
grid = {[0 1]};
A = pdmat(grid, @(alpha2) (1 - alpha2) * A1 + alpha2 * A2, ...
    Degree=1);
P = pdvar(2, grid, 'symmetric', Degree=decisionDegree);
eta = sdpvar(1, 1);
blockLmi = [P, A' * P; P * A, P] >= eta * eye(4);
pCoeff = P.coeffs(1);
normalization = trace(pCoeff{1}) + trace(pCoeff{2}) == 2;
F = [blockLmi, normalization];
diagnostic = optimize(F, -eta, opts);
```

```text
ROLMIP manual Section 7.1 discrete-time stability
  solver=sedumi, problem=0 (Successfully solved (SeDuMi)), classification=solved
  elapsed=0.474 s, optimized margin=0.0545582, min residual=-1.11e-11
  source minimum residual=0.056108, strict-feasibility match=1
```

**Meaning.** The margin $0.0546$ is positive, so every fixed $\rho$ gives a stable system.
The source prints the residual $0.0561$ of its own solution, but that number measures a
different matrix. The match flag therefore requires only a positive margin.

### A Mass, A Spring, And A Damper

**Question.** A unit mass with stiffness $k$ and damping $d$ obeys $\dot x=A(k,d)x$. For
which box of values does one constant $P$ prove stability?

$$
A(k,d)=\begin{bmatrix}0&1\\-k&-d\end{bmatrix}
$$

<figure class="diagram-frame plot-figure">
<div class="diagram-frame__body">
<svg class="plot-figure__boxes" viewBox="0 0 360 250" role="img" aria-label="Two parameter boxes in the plane of stiffness k and damping d. Box 1 covers k from 9.51 to 12.49 and d from 0.451 to 0.749, and a constant P works there. Box 2 covers k from 4 to 8 and d from 0.1 to 0.3, and needs a P that depends on k.">
<path class="axis" d="M40 210H352M40 210V14" />
<path class="axis" d="M70 210v5M130 210v5M190 210v5M250 210v5M310 210v5M40 164h-5M40 118h-5M40 72h-5M40 26h-5" />
<rect class="box box--constant" x="235.3" y="37.7" width="89.4" height="68.5" />
<rect class="box box--varying" x="70" y="141" width="120" height="46" />
<g text-anchor="middle"><text x="70" y="229">4</text><text x="130" y="229">6</text><text x="190" y="229">8</text><text x="250" y="229">10</text><text x="310" y="229">12</text><text x="345" y="229" class="name">k</text></g>
<g text-anchor="end"><text x="31" y="214">0</text><text x="31" y="168">0.2</text><text x="31" y="122">0.4</text><text x="31" y="76">0.6</text><text x="31" y="30">0.8</text></g>
<text x="48" y="22" class="name">d</text>
<g text-anchor="middle"><text x="280" y="68">constant P</text><text x="280" y="85">works</text><text x="130" y="169">needs P(k)</text><text x="280" y="30" class="tag">box 1</text><text x="130" y="134" class="tag">box 2</text></g>
<g><text x="66" y="66">stable for every</text><text x="66" y="83">fixed k and d</text><text x="66" y="100">above zero</text></g>
</svg>
</div>
<figcaption>

Both boxes lie where every fixed spring and damper is stable. The second one has less
damping and a wider relative stiffness range.

</figcaption>
</figure>

**Model.** With two parameters, the model has two grids and a degree with two components.
The script solves it once per box.

**Code.** [`mass_spring_damper_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/mass_spring_damper_stability.m), from Duan and Yu
(2013), Example 4.10. The script uses a constant $P$, Direct, and SDPT3.

```matlab
% excerpt of mass_spring_damper_stability.m
grid = {bounds(1, :), bounds(2, :)};
A = pdmat(grid, @(k, d) [0 1; -k -d], Degree=[1 1]);
P = pdvar(2, grid, 'symmetric', Degree=degree);
eta = sdpvar(1, 1);
stability = A' * P + P * A <= -eta * eye(2);
positive = P >= eta * eye(2);
pCoeff = P.coeffs([1 1]);
F = [stability, positive, trace(pCoeff{1}) == 1];
diagnostic = optimize(F, -eta, opts);
```

```text
Yu and Duan 2013, Example 4.10
  certified box: problem=0 (Successfully solved (SDPT3)), class=solved, eta=0.000108294, residual=-3.66e-08, elapsed=1.605 s
  non-certified box: problem=0 (Successfully solved (SDPT3)), class=solved, eta=-0.182879, residual=-1.07e-07, elapsed=0.143 s
  printed-P minimum vertex margin=0.00281394, source check=1
  conclusion match=1
```

**Meaning.** Box 1 is certified, with a small positive margin. On box 2 the best margin is
$-0.183$. For a constant $P$ the four coefficients are the values at the four corners, so
this verdict is conclusive: no constant $P$ works there. The mass itself is stable at
every point of the box.

**Continue with $P(k)$.** The energy of the mass, $\tfrac12kx_1^2+\tfrac12x_2^2$, depends on
$k$. That suggests a $P$ of degree one in $k$. The listing repeats box 2 with that $P$, first
for fixed $k$ and then for a stiffness that moves with $|\dot k|\le v$. A $P$ that is
constant in $d$ allows $d$ to move at any speed, so its rate bound is set to zero.

```matlab
grid = {[4 8], [0.1 0.3]};
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
degreeInK = [0; 1; 1; 1];
rateBound = [0; 0; 0.5; 1];
margin = zeros(4, 1);
for i = 1:4
    yalmip('clear')
    A = pdmat(grid, @(k, d) [0 1; -k -d], Degree=[1 1]);
    P = pdvar(2, grid, Degree=[degreeInK(i) 0]);
    v = rateBound(i);
    dP = rhodiff(P, [-v v; 0 0]);
    eta = sdpvar(1);
    p = P.coeffs([1 1]);
    F = [dP + P*A + A'*P <= -eta*eye(2), ...
        P >= eta*eye(2), trace(p{1}) == 1];
    sol = optimize(F, -eta, opts);
    assert(sol.problem == 0, sol.info)
    margin(i) = round(value(eta), 4);
end
results = table(degreeInK, rateBound, margin)
```

```text
results =
  4×3 table
    degreeInK    rateBound    margin
    _________    _________    _______

        0             0       -0.1829
        1             0         0.032
        1           0.5        0.0127
        1             1       -0.0049
```

The linear $P$ certifies box 2 when $k$ is fixed or moves slowly enough. Row 2 covers a fixed $k$ only, while row 3 covers every
$k(t)$ with $|\dot k|\le0.5$. Row 4 is inconclusive for $|\dot k|\le1$, so continue there
with the steps for a
[failed solve](/GriD-LMIA/examples/solver-smoke/#the-solver-reports-infeasible-what-now).

### A Published Gain Bound

**Question.** Does the package reproduce the bound $\gamma=6.05101325$ for the plant of
Masubuchi, Kume, and Shimemura?

**Model.** This is the plant and the block LMI of the
[gain example](/GriD-LMIA/examples/solver-smoke/#how-much-can-the-plant-amplify-a-disturbance).
The script selects Putinar with Gram order 5 and adds a small margin for $P\succ0$.

**Code.** [`lpv_l2_gain_univariate.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/lpv_l2_gain_univariate.m), from Masubuchi, Kume,
and Shimemura (1998), Example 1. The script uses a linear $P$,
[`usePutinar(5)`](/GriD-LMIA/documents/reference/pdlmi/useputinar/), and SDPT3.

```matlab
% excerpt of lpv_l2_gain_univariate.m
dP = rhodiff(P, [-1 1]);
boundedReal = [dP + P * A + A' * P, P * B, C'; ...
    B' * P, -gamma * eye(2), D'; ...
    C, D, -gamma * eye(2)] <= 0;
certified = boundedReal.usePutinar(gramOrder);
F = [certified, P >= strictMargin * eye(2), gamma >= 0];
diagnostic = optimize(F, gamma, opts);
```

```text
Masubuchi 1998 univariate SOS
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=feasible
  elapsed=50.193 s, gamma=6.05101325, min residual=-8.53e-14
  source gamma=6.05101325, tolerance=5.0e-04, match=1
```

**Meaning.** The value equals the entry for degree one, Putinar, and one cell in the gain
example. With one parameter the default Gram order is already
[exact](/GriD-LMIA/documents/math/finite-certificates/markov-lukacs-and-putinar/#why-the-one-parameter-forms-are-exact). A higher order adds
unknowns and solve time, here 50 seconds, but does not change the bound. Keep the default
unless you have to match a published setting.

### Three Moving Parameters

**Question.** How does the model grow with three parameters?

**Model.** The plant is

$$
\begin{gathered}
A=\begin{bmatrix}0&I_2\\A_{21}&A_{22}\end{bmatrix},\quad
A_{21}=\begin{bmatrix}-2\rho_1&\rho_1\\\rho_2&-\rho_2\end{bmatrix},\quad
A_{22}=\begin{bmatrix}-\rho_1\rho_3&0\\0&-\rho_2\rho_3\end{bmatrix},\\
B=\begin{bmatrix}0&0&\rho_1&0\end{bmatrix}^\top,\qquad
C=\begin{bmatrix}0&1&0&0\end{bmatrix},\qquad D=0.
\end{gathered}
$$

The ranges are $\rho_1\in[\tfrac23,2]$, $\rho_2\in[0.8,\tfrac43]$, $\rho_3\in[1,3]$, and the
rate limits are $|\dot\rho_1|\le1$, $|\dot\rho_2|\le0.4$, $|\dot\rho_3|\le0.5$. The grid,
the degree, and the rate bounds get one entry per parameter.

**Code.** [`lpv_l2_gain_three_parameter.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/lpv_l2_gain_three_parameter.m), from Agulhari and
coauthors (2019) and the ROLMIP manual, Section 7.2. The script uses degree one per parameter,
Direct, and SDPT3.

```matlab
% excerpt of lpv_l2_gain_three_parameter.m
A = pdmat(grid, Afun, Degree=[1 1 1]);
B = pdmat(grid, Bfun, Degree=[1 0 0]);
P = pdvar(4, grid, 'symmetric', Degree=decisionDegree);
gamma = sdpvar(1, 1);
dP = rhodiff(P, [-1 1; -0.4 0.4; -0.5 0.5]);
boundedReal = [dP + P * A + A' * P, P * B, C'; ...
    B' * P, -gamma, D'; ...
    C, D, -gamma] <= 0;
F = [boundedReal, P >= strictMargin * eye(4), gamma >= 0];
diagnostic = optimize(F, gamma, opts);
```

```text
Agulhari three-parameter Direct certificate
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=feasible
  elapsed=0.822 s, gamma=1.69895266, min residual=5.41e-11
  source gamma=1.69895266, tolerance=5.0e-04, match=1
```

**Meaning.** The gain is at most $1.699$ for all admissible motions. The size is what
changes: one cell already has $2^3=8$ rate corners and $3^3=27$ coefficients, hence 216
constraints for `boundedReal`. Two cells per parameter multiply this by 8, so refine one
parameter at a time.

The scripts join constraints in brackets, as described for
[`pdlmi.horzcat`](/GriD-LMIA/documents/reference/pdlmi/#api-horzcat) and
[`pdlmi.vertcat`](/GriD-LMIA/documents/reference/pdlmi/#api-vertcat).

<span id="deterministic-full-box-selection"></span>
<span id="deterministic-putinar-selection"></span>
<span id="deterministic-sparsefullbox-selection"></span>
<span id="deterministic-sparseputinar-selection"></span>
<span id="solver-smoke-cases"></span>

## Selector Transcripts

These short transcripts require YALMIP but no solver, and they show the constraints that
each selector builds:

- [Pólya, default orders, sparse endpoints, and return to Direct](/GriD-LMIA/examples/certificate-selection/#check-a-selection-before-solving)
- [`usePutinar`](/GriD-LMIA/documents/reference/pdlmi/useputinar/#deterministic-transcript-example)
- [`useSpPut`](/GriD-LMIA/documents/reference/pdlmi/usespput/#examples)
- [`useSpBox`](/GriD-LMIA/documents/reference/pdlmi/usespbox/#deterministic-transcript)
- [`useFullBox`](/GriD-LMIA/documents/reference/pdlmi/usefullbox/#deterministic-transcript-example)

## Setup And Verification

Install the package once from its folder. The test suite is optional and takes a few
minutes:

```matlab
report = install_pd_lmi();
results = tests.run_all();
```

[`install_pd_lmi`](/GriD-LMIA/documents/getting-started/installation/) adds the package to
the MATLAB path and reports the solver it found.
[`tests.run_all`](/GriD-LMIA/install/#testsrun_all) runs the unit tests of every class.

<span id="current-solver-boundary"></span>

## Manual Reproduction Boundary

The outputs on this page come from MATLAB R2026b with YALMIP 20250626. Elapsed times and
last digits vary with the machine and the solver.

The example scripts are excluded from `tests.run_all()`, because their runs depend on the
solver. Since several matrices $P$ can be optimal, the scripts compare objectives, margins,
or residual signs. YALMIP code `1` is printed as `infeasible` and any other nonzero code as
`unknown`.

## See Also

[Splines And Bernstein Polynomials From Scratch](/GriD-LMIA/documents/math/primer/) ·
[Certificate Map And Selection Guide](/GriD-LMIA/documents/math/sos-certificates/) ·
[DPD-LMI And LPV L2-Gain Model](/GriD-LMIA/documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/) ·
[`pdmat`](/GriD-LMIA/documents/reference/pdmat/) ·
[`pdvar`](/GriD-LMIA/documents/reference/pdvar/) ·
[`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/) ·
[`pdlmi`](/GriD-LMIA/documents/reference/pdlmi/) ·
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/) ·
[Task, Example, And Diagnostic Lookup](/GriD-LMIA/documents/reader-aids/#example-map)
