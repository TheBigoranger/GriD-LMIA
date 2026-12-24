---
title: Prove Stability, Bound A Gain, Design A Controller
description: Four solved models with questions, code, output, and pictures, including what to do when the solver reports infeasible.
---

<nav class="manual-trail">
  <a href="/GriD-LMIA/examples/">Examples</a>
  <span>/</span>
  <span>Prove Stability, Bound A Gain, Design A Controller</span>
</nav>

The four models build on each other. You learn to:

1. Prove [stability](#one-lyapunov-matrix-or-a-family) with a Lyapunov matrix that depends
   on the parameter.
2. Bound the [gain](#how-much-can-the-plant-amplify-a-disturbance) of a plant whose
   parameter moves.
3. Find the cause of a [failed solve](#the-solver-reports-infeasible-what-now).
4. Design a [feedback gain](#which-feedback-gain-suits-each-parameter-value) that follows
   the parameter.

The words cell, degree, and coefficient come from the
[primer](/GriD-LMIA/documents/math/primer/). The outputs come from MATLAB R2026b
with YALMIP 20250626 and MOSEK. For another solver, replace the name `'mosek'` and
expect the last printed digits to change.

<span id="parameter-dependent-lyapunov-variable"></span>
<span id="parameter-dependent-lyapunov-feasibility"></span>

## One Lyapunov Matrix Or A Family?

**Question.** For each fixed $\rho$, both eigenvalues of $A(\rho)$ have real part
$-1$. Can one constant matrix $P$ prove stability for all fixed $\rho$ at once, or
does $P$ have to follow $\rho$?

**Model.** The plant is $\dot x=A(\rho)x$ with

<div className="solver-one-line">

$$
A(\rho)=(1-\rho)\begin{bmatrix}-1&-1\\1&-1\end{bmatrix}
+\rho\begin{bmatrix}-1&-10\\0.1&-1\end{bmatrix},
\qquad \rho\in[0,1].
$$

</div>

The Lyapunov function $V=x^\top P(\rho)x$ proves stability when

$$
\begin{gathered}
P(\rho)\succ0,\\
P(\rho)A(\rho)+A(\rho)^\top P(\rho)\preceq-I.
\end{gathered}
$$

The right side $-I$ gives $V$ a concrete meaning, because integrating
$\dot V\le-x^\top x$ shows that $x(0)^\top P(\rho)x(0)$ bounds
$\int_{0}^{\infty}x^\top x\,dt$. A smaller $P$ gives a tighter bound, so the listing
minimizes the average trace $J$ of $P$ over the interval.

**Code.** The loop tries a constant $P$ (degree 0) and then a linear one (degree 1).

```matlab
yalmip('clear')
A = pdmat([0 1], @(rho) (1 - rho)*[-1 -1; 1 -1] + ...
    rho*[-1 -10; 0.1 -1], Degree=1);
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
problemCode = zeros(1, 2);
for m = [0 1]
    P = pdvar(2, [0 1], Degree=m);
    R = P*A + A'*P;
    p = P.coeffs(1);
    J = (trace(p{1}) + trace(p{end}))/2;
    sol = optimize([R <= -eye(2), P >= 1e-3*eye(2)], J, opts);
    problemCode(m + 1) = sol.problem;
end
problemCode
assert(sol.problem == 0, sol.info)
Psol = value(P);
Rsol = value(R);
J = value(J)
rho = linspace(0, 1, 201);
minEigP = min(arrayfun(@(r) min(eig(Psol.evaluate(r))), rho))
maxEigR = max(arrayfun(@(r) max(eig(Rsol.evaluate(r))), rho))
```

```text
problemCode =
     1     0

J =
    7.2552

minEigP =
    0.2549

maxEigR =
   -1.0000
```

**Meaning.** Code `1` means infeasible and code `0` means solved. For a constant $P$
this verdict is conclusive: $PA+A^\top P$ is then linear in $\rho$, so its two
coefficients are its values at $\rho=0$ and $\rho=1$, and both are necessary.
A linear $P$ succeeds.

<figure class="diagram-frame plot-figure">
<div class="plot-figure__card plot-figure__card--pair" style="--plot-panel: 654 / 538">
<img src="/GriD-LMIA/plots/example-lyapunov.png" width="1308" height="538" loading="lazy" alt="Entries of the solved P over rho from 0 to 1. P22 rises in a straight line from about 0.5 to 12.9. P11 falls slightly and stays below 1. P12 equals P21 and falls from about 0 to about -1.2." />
<img src="/GriD-LMIA/plots/example-lyapunov.png" width="1308" height="538" loading="lazy" alt="Two eigenvalue curves over rho. The smallest eigenvalue of P stays between about 0.25 and 0.7, above zero. The largest eigenvalue of PA plus its transpose stays between about -1.4 and -1." />
</div>
<figcaption>

$P_{22}$ grows from about $0.5$ to $12.9$ while $P_{11}$ stays below $1$. The
trajectories explain why: they spiral along circles at $\rho=0$ and along ellipses ten
times longer in $x_1$ than in $x_2$ at $\rho=1$. The eigenvalues in the second plot
have the required signs on the whole interval.

</figcaption>
</figure>

The proof is the set of coefficient constraints that the solver satisfied, and the sampled
eigenvalues are an independent check. [`value(P)`](/GriD-LMIA/documents/reference/pdvar/value/)
returns the solution as known data, and
[`plot(Psol)`](/GriD-LMIA/documents/reference/pdmat/plot/) draws its entries.

This result covers every constant $\rho$. It does not cover a parameter that moves in
time, which adds the term $\dot P$ and comes next.

<span id="block-pd-lmi-objective"></span>
<span id="induced-l2-gain-with-rate-vertex-derivatives"></span>

## How Much Can The Plant Amplify A Disturbance?

**Question.** The plant $\dot x=A(\rho)x+B(\rho)w$ with output $z=x$ has a parameter
$\rho\in[0,1]$ that moves with $|\dot\rho|\le1$. Find a number $\gamma$ with
$\lVert z\rVert_2\le\gamma\lVert w\rVert_2$ for every disturbance $w$ and every such
parameter motion.

**Model.** The matrices are

<div className="solver-one-line">

$$
A(\rho)=\begin{bmatrix}-1&0.5\\-1&-2\end{bmatrix}
+\rho\begin{bmatrix}-1.3&-20\\2&-10\end{bmatrix}.
$$

</div>

<div className="solver-one-line">

$$
B(\rho)=\begin{bmatrix}1&-4\\-1&-1\end{bmatrix}
+\rho\begin{bmatrix}2.2&0.5\\-6&-5\end{bmatrix}.
$$

</div>

By the [bounded-real condition](/GriD-LMIA/documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/#bounded-real-dpd-lmi),
$\gamma$ is a valid bound if some $P(\rho)$ satisfies, for all admissible $\rho$ and
$\dot\rho$,

$$
\begin{aligned}
&\Biggl[\begin{matrix}
\dot{P}+PA+A^\top P & PB & I \\
B^\top P & -\gamma I & 0 \\
I & 0 & -\gamma I
\end{matrix}\Biggr]\preceq0,\\
&P(\rho)\succeq0.
\end{aligned}
$$

**Code.** [`rhodiff(P, [-1 1])`](/GriD-LMIA/documents/reference/pdvar/rhodiff/) builds
$\dot P$ at both ends of the rate interval. The gain $\gamma$ is an ordinary YALMIP
variable.

```matlab
yalmip('clear')
grid = linspace(0, 1, 2);
A = pdmat(grid, @(rho) [-1 0.5; -1 -2] + ...
    rho*[-1.3 -20; 2 -10], Degree=1);
B = pdmat(grid, @(rho) [1 -4; -1 -1] + ...
    rho*[2.2 0.5; -6 -5], Degree=1);
P = pdvar(2, grid, Degree=1);
gamma = sdpvar(1);
E1 = [rhodiff(P, [-1 1]) + P*A + A'*P, P*B, eye(2); ...
      B'*P, -gamma*eye(2), zeros(2); ...
      eye(2), zeros(2), -gamma*eye(2)] <= 0;
E2 = P >= 0;
constraintCounts = [numel(E1.Constraints), numel(E2.Constraints)]
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
sol = optimize([E1, E2], gamma, opts);
assert(sol.problem == 0, sol.info)
gammaValue = value(gamma)
```

```text
constraintCounts =
     6     2

gammaValue =
    6.7991
```

**Meaning.** Every admissible motion that starts at $x(0)=0$ has
$\lVert z\rVert_2\le6.7991\,\lVert w\rVert_2$, up to solver accuracy. `E1` has degree two because $P$ and $A$ both have degree one.
Its 3 coefficients at 2 rate ends give 6 constraints, each a $6\times6$ LMI. `E2`
has 2 coefficients, each a $2\times2$ LMI. With more cells, this pattern repeats once per cell.

### What More Cells, A Higher Degree, Or A Stronger Certificate Buy

Is $6.7991$ a property of the plant or of the model? Three edits of the listing answer
this:

- For $n$ cells, use `grid = linspace(0, 1, n + 1)`.
- For degree $m$, use `Degree=m` in `pdvar`.
- For another certificate, insert `E1 = E1.usePutinar()` and `E2 = E2.usePutinar()`
  before the solve, or `E1 = E1.usePolya(2)`.

<figure class="diagram-frame plot-figure">
<div class="plot-figure__card">
<img src="/GriD-LMIA/plots/example-gamma-sweep.png" width="1230" height="715" loading="lazy" alt="Certified gain bound against 1, 2, 4, 8, and 16 cells. A constant P stays at 7.58 for every grid. With degree 1, Direct falls from 6.80, Pólya from 6.47, and Putinar from 6.05, and all three meet near 5.80 at 16 cells. Degree 3 with Putinar falls from 5.93 to 5.77. A gray line at 5.58 marks the largest frozen gain." />
</div>
<figcaption>

Lower is better, and every point is a valid bound. The gray line at $5.5795$ is a floor
that every bound must respect. [Open the plot in full size](/GriD-LMIA/plots/example-gamma-sweep.png).

</figcaption>
</figure>

| Number of cells | 1 | 2 | 4 | 16 |
| :--- | ---: | ---: | ---: | ---: |
| Constant $P$ | 7.5849 | 7.5849 | 7.5849 | 7.5849 |
| Degree 1, Direct | 6.7991 | 6.2347 | 5.9798 | 5.7976 |
| Degree 1, Pólya 2 | 6.4725 | 6.1082 | 5.9353 | 5.7946 |
| Degree 1, Putinar | 6.0510 | 5.9530 | 5.9041 | 5.7940 |
| Degree 3, Direct | 6.3245 | 5.9938 | 5.8192 | 5.7690 |
| Degree 3, Putinar | 5.9311 | 5.7801 | 5.7694 | 5.7665 |

- **A constant $P$ stays at 7.5849.** More cells add constraints and leave $P$ with the
  same three unknowns.
- **The certificate matters most on a coarse grid.** With one parameter, Putinar is
  [exact](/GriD-LMIA/documents/math/finite-certificates/markov-lukacs-and-putinar/#why-the-one-parameter-forms-are-exact)
  for its grid and degree. So $6.0510$ is the best that a linear $P$ on one cell
  can do.
- **Grid and degree give $P$ more freedom.** Two cells with degree three and Putinar
  already reach $5.7801$.

**How much is left?** A constant $\rho$ is an admissible motion, so the gain of any
frozen plant is a lower limit for every bound. The largest gain over 101 frozen values
is $5.5795$, at $\rho=0.16$. The gain of the plant lies between $5.5795$ and $5.7665$,
and further tuning can improve the bound by about 3 percent at most.

## The Solver Reports Infeasible. What Now?

**Question.** An infeasible status has three possible causes: the certificate is too weak,
$P$ has too little freedom, or the original inequality itself is infeasible. How do you
tell them apart? Start from the code in `sol.problem`:

- **Code `0`:** the certificate holds up to solver tolerance. Read the solution with `value`.
- **Code `1`:** this grid, degree, and certificate are infeasible together. This does
  not answer the original question. Follow the three steps below.
- **Any other code:** the solver stopped early. Print `yalmiperror(sol.problem)`, rescale
  the data, or try another solver.

When the data contain only known functions, `toYalmip` may return `false` with a warning.
The data then fail the selected test. This does not settle the sign of the function, so
select a [stronger certificate](/GriD-LMIA/examples/certificate-selection/).

**Model.** Take the plant of the previous section and demand $\gamma=6$ with one cell,
degree one, and Direct.

**Code.** The function fixes $\gamma$ and returns the problem code. When the cell count is a
number, it builds the model on that grid, and when the count is empty, it freezes the plant at
a given $\rho$. Save the listing as a script file, because it defines a function.

```matlab
gamma = [6; 6; 6; 5.5; 5.5];
model = ["1 cell, Direct"; "1 cell, Putinar"; "2 cells, Putinar"; ...
    "2 cells, Putinar"; "frozen at 0.16"];
problemCode = [tryGain(6, 1, false); tryGain(6, 1, true); ...
    tryGain(6, 2, true); tryGain(5.5, 2, true); ...
    tryGain(5.5, [], false, 0.16)];
results = table(gamma, model, problemCode)

function code = tryGain(gamma, cells, strong, rho0)
    yalmip('clear')
    A = @(rho) [-1 0.5; -1 -2] + rho*[-1.3 -20; 2 -10];
    B = @(rho) [1 -4; -1 -1] + rho*[2.2 0.5; -6 -5];
    if isempty(cells)
        A = A(rho0);  B = B(rho0);  P = sdpvar(2);  dP = zeros(2);
    else
        grid = linspace(0, 1, cells + 1);
        A = pdmat(grid, A, Degree=1);
        B = pdmat(grid, B, Degree=1);
        P = pdvar(2, grid, Degree=1);
        dP = rhodiff(P, [-1 1]);
    end
    gain = [dP + P*A + A'*P, P*B, eye(2); ...
        B'*P, -gamma*eye(2), zeros(2); ...
        eye(2), zeros(2), -gamma*eye(2)] <= 0;
    positive = P >= 0;
    if strong
        gain = gain.usePutinar();
        positive = positive.usePutinar();
    end
    sol = optimize([gain, positive], [], ...
        sdpsettings('solver', 'mosek', 'verbose', 0));
    code = sol.problem;
end
```

```text
results =
  5×3 table
    gamma          model           problemCode
    _____    __________________    ___________

       6     "1 cell, Direct"           1
       6     "1 cell, Putinar"          1
       6     "2 cells, Putinar"         0
     5.5     "2 cells, Putinar"         1
     5.5     "frozen at 0.16"           1
```

**Meaning.** The five rows follow the search in order:

1. **Strengthen the certificate and keep $P$.** Row 2 is still infeasible. With one
   parameter Putinar is exact, so the cause lies in $P$: no linear $P$ on one cell
   works for $\gamma=6$. With several parameters the Gram certificates are only
   sufficient, and this step stays inconclusive.
2. **Give $P$ more freedom.** Refine the grid or raise the degree. Row 3 certifies
   $\gamma=6$ with two cells.
3. **Look for a proof that the target is impossible.** Row 4 is infeasible for $\gamma=5.5$,
   so fix $\rho$ at one value and solve the ordinary LMI there. The full problem contains
   this condition, so an infeasible frozen LMI means that the target cannot be met. Row 5 does
   this at $\rho=0.16$ and is infeasible too, so the target must be relaxed.

When every frozen LMI is feasible, you still do not know whether the target can be met.
Then minimize $\gamma$ instead of fixing it, and compare the optimum with the largest frozen gain.

## Which Feedback Gain Suits Each Parameter Value?

**Question.** The models so far analyze a given plant, while here the controller is unknown
too. The unstable plant $\dot x=A(\rho)x+B(\rho)u$ has a measured parameter $\rho\in[-1,1]$ with
$|\dot\rho|\le1$. Which feedback $u=K(\rho)x$ keeps the cost
$\int_{0}^{\infty}(x^\top x+u^2)\,dt$ small, and what does it gain over one constant $K$?

**Model.** The plant is

$$
A(\rho)=\begin{bmatrix}0&1\\2+2\rho&0\end{bmatrix},\qquad
B(\rho)=\begin{bmatrix}0\\1.5+\rho\end{bmatrix}.
$$

Take $V=x^\top X(\rho)^{-1}x$ and ask for $\dot V+x^\top x+u^2\le0$. The cost is then at
most $x(0)^\top X(\rho(0))^{-1}x(0)$. Three steps make the condition affine in the
unknowns:

1. Since $\tfrac{d}{dt}X^{-1}=-X^{-1}\dot XX^{-1}$, multiplying by $X$ from both sides
   leaves the term $-\dot X$.
2. One unknown $Y=KX$ replaces the product of two unknowns. Afterwards $K=YX^{-1}$.
3. A Schur complement moves $XX$ and $Y^\top Y$ out of the first block.

With $H=AX+XA^\top+BY+Y^\top B^\top-\dot X$, the result for all admissible $\rho$ and
$\dot\rho$ is

$$
\Biggl[\begin{matrix}
H&X&Y^\top\\
X&-I&0\\
Y&0&-1
\end{matrix}\Biggr]\preceq0,
\qquad
\begin{bmatrix}Z&I\\I&X\end{bmatrix}\succeq0.
$$

The second inequality says $Z\succeq X^{-1}$ and forces $X\succ0$. Hence
$\operatorname{tr}Z$ bounds the cost from $x(0)=(1,0)$ plus the cost from $x(0)=(0,1)$.
The objective $J$ is the average of $\operatorname{tr}Z(\rho)$ over $\rho$, which is the
mean of its coefficients.

**Code.** Degree 0 designs one constant gain, while degree 2 lets the gain follow $\rho$. The
result table lists $J$ as `cost`, $K(-1)$ as `gainLeft`, and $K(1)$ as `gainRight`.

```matlab
yalmip('clear')
A = pdmat([-1 1], @(rho) [0 1; 2 + 2*rho, 0], Degree=1);
B = pdmat([-1 1], @(rho) [0; 1.5 + rho], Degree=1);
opts = sdpsettings('solver', 'mosek', 'verbose', 0);
degree = [0; 2];
cost = zeros(2, 1);
gainLeft = zeros(2, 2);
gainRight = zeros(2, 2);
for i = 1:2
    m = degree(i);
    X = pdvar(2, [-1 1], Degree=m);
    Y = pdvar(1, 2, [-1 1], "full", Degree=m);
    Z = pdvar(2, [-1 1], Degree=m);
    decay = [A*X + X*A' + B*Y + Y'*B' - rhodiff(X, [-1 1]), X, Y'; ...
        X, -eye(2), zeros(2, 1); ...
        Y, zeros(1, 2), -1] <= 0;
    bound = [Z, eye(2); eye(2), X] >= 0;
    z = Z.coeffs(1);
    J = 0;
    for k = 1:numel(z)
        J = J + trace(z{k})/numel(z);
    end
    sol = optimize([decay, bound], J, opts);
    assert(sol.problem == 0, sol.info)
    Xs = value(X);
    Ys = value(Y);
    K = @(rho) Ys.evaluate(rho)/Xs.evaluate(rho);
    cost(i) = round(value(J), 4);
    gainLeft(i, :) = round(K(-1), 3);
    gainRight(i, :) = round(K(1), 3);
end
results = table(degree, cost, gainLeft, gainRight)
```

```text
results =
  2×4 table
    degree     cost         gainLeft           gainRight
    ______    ______    ________________    ________________

      0       11.267    -2.873    -2.396    -2.873    -2.396
      2        8.402    -2.545    -2.598    -2.288    -1.003
```

<figure class="diagram-frame plot-figure">
<div class="plot-figure__card plot-figure__card--pair" style="--plot-panel: 655 / 566">
<img src="/GriD-LMIA/plots/example-state-feedback.png" width="1310" height="566" loading="lazy" alt="Feedback gains over rho from -1 to 1. The scheduled K1 rises from -2.55 to -2.29 and the scheduled K2 from -2.60 to -1.00. The constant gains are horizontal lines at -2.87 for K1 and -2.40 for K2." />
<img src="/GriD-LMIA/plots/example-state-feedback.png" width="1310" height="566" loading="lazy" alt="First state over time from 0 to 6 with rho equal to sine of t. Both loops start at 1 and decay to about 0. The scheduled loop is lower from about time 1.3 to 5." />
</div>
<figcaption>

The gains, and the first state from $x(0)=(1,0)$ while the parameter moves as
$\rho(t)=\sin t$, which respects $|\dot\rho|\le1$. The scheduled loop settles faster.

</figcaption>
</figure>

**Meaning.** Scheduling lowers the guaranteed cost by 25 percent. The input is five
times more effective at $\rho=1$ than at $\rho=-1$, and the scheduled controller uses
less than half the second gain there.

The guarantee covers all admissible motions, so a single trajectory may show a smaller
difference:

| Loop | Simulated cost | Guaranteed cost |
| :--- | ---: | ---: |
| Constant gain | 4.35 | 5.58 |
| Scheduled gain | 4.17 | 4.34 |

To use the controller, evaluate $X$ and $Y$ at the measured $\rho$ and divide, as the
handle `K` does. The guarantee requires $\rho\in[-1,1]$ and $|\dot\rho|\le1$.

## Boundary

GriD-LMIA builds the constraints but does not solve them, so call YALMIP's `optimize`
yourself. Read `value(...)` only after `sol.problem == 0`. Comparisons in the package are non-strict,
so a strict inequality needs an explicit margin such as `1e-3*eye(2)`, as described in
the [notation](/GriD-LMIA/documents/math/notation/#strict-theory-and-software-constraints).

The Lyapunov and gain models are also solver tests of the package, in
[`test_solver_smoke.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/%2Btests/%2Bpdlmi/%2Bsolver/test_solver_smoke.m).
The tests check the problem codes and that the recovered values are finite, because the
last digits vary with the solver and its tolerances.

## See Also

[Examples](/GriD-LMIA/examples/) ·
[Compare The Six Certificates](/GriD-LMIA/examples/certificate-selection/) ·
[DPD-LMI And LPV L2-Gain Model](/GriD-LMIA/documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/) ·
[Rate-Box Reduction And Interface Analysis](/GriD-LMIA/documents/math/modeling-and-analysis/rate-box-and-interface-analysis/) ·
[`pdmat` constructor](/GriD-LMIA/documents/reference/pdmat/constructor/) ·
[`pdvar` constructor](/GriD-LMIA/documents/reference/pdvar/constructor/) ·
[`pdvar` comparisons](/GriD-LMIA/documents/reference/pdvar/comparisons/) ·
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/)
