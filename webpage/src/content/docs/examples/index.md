---
title: Examples
description: Runnable GriD-LMIA workflows using current public APIs.
---

<nav class="manual-trail"><a href="/GriD-LMIA/">Welcome</a><span>/</span><span>Examples</span></nav>

These examples complement the reference pages with executable workflows. The
root [`example/`](https://github.com/TheBigoranger/GriD-LMIA/tree/main/example)
catalog contains five independent, source-grounded reproduction scripts.

## Setup And Verification

```matlab
% Start MATLAB in the cloned GriD-LMIA repository.
projectRoot = pwd;
report = install_pd_lmi();
results = tests.run_all();
```

The [`install_pd_lmi`](/GriD-LMIA/documents/getting-started/installation/) installer adds `projectRoot` directly at the end of the MATLAB path. The
[`tests.run_all`](/GriD-LMIA/install/#testsrun_all) entry point runs installation, helper, `pdbase`,
`pdmat`, `pdvar`, and `pdlmi` tests. `pdvar` and `pdlmi` workflows require
YALMIP on the MATLAB path.

## Source-Grounded Reproduction Catalog

Each script starts with its publication provenance, exact model setting,
certificate choice, numerical target, comparison rule, measured runtime, and
named parameters that users may tune. The installer leaves `example/` off the
path, so run a script with `run` and its full path, one script at a time after
package installation.

```matlab
exampleDir = fullfile(fileparts(which('install_pd_lmi')), 'example');
run(fullfile(exampleDir, 'lpv_l2_gain_univariate.m'))
```

<div class="example-catalog">

| Script and source | Default certificate setting | Expected outcome | Primary tunables |
| :--- | :--- | :--- | :--- |
| [`lpv_l2_gain_univariate.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/lpv_l2_gain_univariate.m), Masubuchi, Kume, and Shimemura (1998), Example 1 | One cell, degree-one $P$, univariate [`usePutinar(5)`](/GriD-LMIA/documents/reference/pdlmi/useputinar/) | $\gamma=6.05101324526206$ within $5\times10^{-4}$ | Grid nodes, decision degree, Gram order, solver, tolerance |
| [`lpv_l2_gain_three_parameter.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/lpv_l2_gain_three_parameter.m), Agulhari et al. (2019) and ROLMIP manual §7.2 | Two nodes and one physical cell per axis, degree-one $P$, [Direct](/GriD-LMIA/documents/reference/pdlmi/usedirect/) | Rate-dependent bound $\gamma=1.69895266198667$ within $5\times10^{-4}$ | Per-axis grid nodes, decision degree, solver, margin |
| [`discrete_time_robust_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/discrete_time_robust_stability.m), [ROLMIP manual §7.1](https://rolmip.github.io/) | Affine $P$, one cell, Direct | Positive optimized margin and strict-feasibility conclusion | Decision degree and solver |
| [`continuous_time_robust_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/continuous_time_robust_stability.m), Yu and Duan (2013), Example 4.9 | Constant $P$, one cell, Direct | Positive endpoint residual for the printed certificate | Parameter bounds, solver, normalization |
| [`mass_spring_damper_stability.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/example/mass_spring_damper_stability.m), Yu and Duan (2013), Example 4.10 | Constant $P$, one cell per axis, Direct | One parameter box certified and absence of a common quadratic certificate reported for the second | Parameter boxes, decision degree, solver |

</div>

The scripts use terminal bracket composition as described by
[`pdlmi.horzcat`](/GriD-LMIA/documents/reference/pdlmi/#api-horzcat) and
[`pdlmi.vertcat`](/GriD-LMIA/documents/reference/pdlmi/#api-vertcat). The full
behavior contract is on the
[`pdlmi` reference](/GriD-LMIA/documents/reference/pdlmi/#pdlmi-concatenation).
Four scripts default to SDPT3. `discrete_time_robust_stability.m` defaults to
SeDuMi. The ROLMIP and textbook examples compare feasibility margins or
residual signs because the decision matrices are nonunique. The second
mass-spring-damper box is expected to report the absence of a common quadratic
certificate under the documented setting. This certificate outcome leaves
plant stability unresolved.

## Manual Reproduction Boundary

The root examples are intentionally excluded from `+tests` and from
`tests.run_all()`. Their solver-specific runs are manual reproduction checks.
A nonzero YALMIP code is classified through `yalmiperror`. Resource and
numerical outcomes retain the `unknown` classification.
The scripts compare objectives, margins, or residual signs instead of requiring
identical nonunique decision matrices.

## Captured Transcripts

The transcripts below come from one run in MATLAB R2026a. The solver messages and
the elapsed times vary with the machine and the solver version. The
`classification` word is `feasible` in the two LPV scripts and `solved` in the
other three, and a nonzero YALMIP code is classified `unknown` unless the code is
`1`, which is classified `infeasible`.

```matlab
exampleDir = fullfile(fileparts(which('install_pd_lmi')), 'example');
run(fullfile(exampleDir, 'lpv_l2_gain_univariate.m'))
```

```text
Masubuchi 1998 univariate SOS
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=feasible
  elapsed=81.998 s, gamma=6.05101325, min residual=-9.24e-14
  source gamma=6.05101325, tolerance=5.0e-04, match=1
```

```matlab
run(fullfile(exampleDir, 'lpv_l2_gain_three_parameter.m'))
```

```text
Agulhari three-parameter Direct certificate
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=feasible
  elapsed=1.091 s, gamma=1.69895266, min residual=5.41e-11
  source gamma=1.69895266, tolerance=5.0e-04, match=1
```

```matlab
run(fullfile(exampleDir, 'discrete_time_robust_stability.m'))
```

```text
ROLMIP manual Section 7.1 discrete-time stability
  solver=sedumi, problem=0 (Successfully solved (SeDuMi)), classification=solved
  elapsed=1.089 s, optimized margin=0.0545582, min residual=-1.11e-11
  source minimum residual=0.056108, strict-feasibility match=1
```

The optimized margin and the printed residual `0.056108` are different quantities.
The script reports the residual for reference and compares only the strict
feasibility of the optimized margin.

```matlab
run(fullfile(exampleDir, 'continuous_time_robust_stability.m'))
```

```text
Yu and Duan 2013, Example 4.9
  solver=sdpt3, problem=0 (Successfully solved (SDPT3)), classification=solved
  elapsed=0.533 s, optimized margin=0.333333, min residual=-1.08e-07
  printed-P minimum endpoint margin=0.152614, source check=1
```

```matlab
run(fullfile(exampleDir, 'mass_spring_damper_stability.m'))
```

```text
Yu and Duan 2013, Example 4.10
  certified box: problem=0 (Successfully solved (SDPT3)), class=solved, eta=0.000108294, residual=-3.66e-08, elapsed=0.319 s
  non-certified box: problem=0 (Successfully solved (SDPT3)), class=solved, eta=-0.182879, residual=-1.07e-07, elapsed=0.198 s
  printed-P minimum vertex margin=0.00281394, source check=1
  conclusion match=1
```

<span id="known-scalar-data"></span>

## Scalar `pdmat`

```matlab
A = pdmat({[0 1]}, {1, 3}, Degree=1);
val = A.evaluate(0.25)
```

```text
val =
    1.5000
```

See the [`pdmat` constructor](/GriD-LMIA/documents/reference/pdmat/constructor/) and [`evaluate`](/GriD-LMIA/documents/reference/pdmat/evaluate/).

<span id="known-matrix-data"></span>

## Tensor-Grid `pdmat`

```matlab
A = pdmat({[0 1], [10 20]}, {1, 3; 5, 7}, Degree=[1 1]);
A.lbls()
```

```text
ans =
     0     0
     0     1
     1     0
     1     1
```

The tensor-cell labels come from [`lbls`](/GriD-LMIA/documents/reference/pdmat/storage-and-elevation/#pdmat-lbls). The [storage page](/GriD-LMIA/documents/reference/pdmat/storage-and-elevation/) explains their order.

## Function-Backed `pdmat`

```matlab
F = pdmat({[0 pi]}, @(rho) sin(rho));
F.evaluate(pi/2)
```

```text
ans =
     1
```

Function-backed objects that omit explicit `Degree` preserve the exact function
handle and stay in evaluation workflows. See [function-backed construction](/GriD-LMIA/documents/reference/pdmat/constructor/) for the exact-evaluator contract.

<span id="rate-derivative"></span>

## `pdvar` And `rhodiff`

```matlab
yalmip('clear')
P = pdvar(1, {[0 1 2]}, RateBounds=[-1 1]);
D = rhodiff(P);

D.NumRateRows
D.RateBounds
```

```text
ans =
     2

ans =
    -1     1
```

See the [`pdvar` constructor](/GriD-LMIA/documents/reference/pdvar/constructor/) and [`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/).

<span id="direct-constraint"></span>

## `pdlmi.toYalmip`

```matlab
yalmip('clear')
P = pdvar(2, {[0 1]}, "symmetric");
C = P >= 0;
F = toYalmip(C);
isa(F, "lmi") || isa(F, "constraint")
length(F)
```

```text
ans =
  logical
   1

ans =
     2
```

The inequality comes from [`pdvar` comparisons](/GriD-LMIA/documents/reference/pdvar/comparisons/), and the export is [`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/). `F` is a YALMIP constraint array. Use ordinary YALMIP solver calls such as `optimize(F, objective, sdpsettings(...))`.

## Deterministic Full-Box Selection

Start with the [certificate-selection workflow](/GriD-LMIA/examples/certificate-selection/)
for a complete Direct-to-Pólya selection, stable six-constraint export, and the
boundary between deterministic assembly and solver execution.

The [`useFullBox` reference](/GriD-LMIA/documents/reference/pdlmi/usefullbox/#deterministic-transcript-example)
contains a solver-independent transcript that compares direct assembly, the
minimum full-box order, an explicit higher order, replacement of a Pólya
selection, and `toYalmip` export counts.

## Deterministic Putinar Selection

The [`usePutinar` reference](/GriD-LMIA/documents/reference/pdlmi/useputinar/#deterministic-transcript-example)
contains a solver-independent transcript that compares direct assembly, the
minimum Putinar order, an explicit higher order, replacement of a Pólya
selection, and `toYalmip` export counts.

## Deterministic SparseFullBox Selection

The [`useSpBox` reference](/GriD-LMIA/documents/reference/pdlmi/usespbox/#deterministic-transcript)
compares an intermediate sliding tensor-window certificate with its exact Direct and
FullBox endpoints, and records the corresponding read-only state.

## Deterministic SparsePutinar Selection

The [`useSpPut` reference](/GriD-LMIA/documents/reference/pdlmi/usespput/#examples)
compares an intermediate tensor-window certificate with its Direct and dense
Putinar endpoints. It also records the two-dimensional size-one behavior and
the read-only `CliqueSize` state.

## Solver Smoke Cases

The solver-facing smoke examples from [`+tests/+pdlmi/+solver/test_solver_smoke.m`](https://github.com/TheBigoranger/GriD-LMIA/blob/main/%2Btests/%2Bpdlmi/%2Bsolver/test_solver_smoke.m) are documented on a dedicated page:

- [Parameter-dependent Lyapunov variable](/GriD-LMIA/examples/solver-smoke/#parameter-dependent-lyapunov-variable)
- [Block PD-LMI objective](/GriD-LMIA/examples/solver-smoke/#block-pd-lmi-objective)

## Current Solver Boundary

The package currently assembles direct or Pólya-elevated coefficient-wise
constraints and the opt-in fixed-order Putinar, SparsePutinar, SparseFullBox, and FullBox
Gram certificates. Solver calls and residual diagnostics use YALMIP's public interfaces.

## See Also

[LPV induced-L2-gain modeling guide](/GriD-LMIA/documents/math/modeling-and-analysis/dpd-lmi-and-lpv-l2-gain/) ·
[Certificate map](/GriD-LMIA/documents/math/sos-certificates/) ·
[`toYalmip`](/GriD-LMIA/documents/reference/pdlmi/toyalmip/) · [`pdmat`](/GriD-LMIA/documents/reference/pdmat/) · [`pdvar`](/GriD-LMIA/documents/reference/pdvar/) · [`rhodiff`](/GriD-LMIA/documents/reference/pdvar/rhodiff/) · [`pdlmi`](/GriD-LMIA/documents/reference/pdlmi/) · [`install_pd_lmi`](/GriD-LMIA/documents/getting-started/installation/) · [Task, Example, And Diagnostic Lookup](/GriD-LMIA/documents/reader-aids/#example-map)
