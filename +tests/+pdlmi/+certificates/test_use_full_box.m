function tests = test_use_full_box
    % Behavioral regressions for pdlmi.use_full_box.
    tests = functiontests(localfunctions);
end

function setupOnce(~)
    % Keep YALMIP decision state local to this suite.
    yalmip("clear");
end

function test_dimensional_tensor_defaults_documented_formulas(testCase)
    % One-dimensional and tensor defaults use their documented formulas.
    intervalExpr = pdvar(1, {[0 1]}, "symmetric", Degree=3);
    interval = pdlmi(intervalExpr, ">=", UseFullBoxPreorder=true);
    direct = pdlmi(intervalExpr, ">=");
    reapplied = direct.useFullBox();

    testCase.verifyTrue(interval.UseFullBoxPreorder);
    testCase.verifyEqual(interval.FullBoxOrder, 1);
    testCase.verifyEqual(reapplied.FullBoxOrder, 1);
    testCase.verifyFalse(reapplied.UsePolya);
    testCase.verifyFalse(reapplied.UsePutinar);
    testCase.verifyFalse(direct.UseFullBoxPreorder, ...
        "Applying a certificate must not mutate the source wrapper.");

    boxExpr = pdvar(1, {[0 1], [2 3]}, ...
        "symmetric", Degree=[3 3]);
    box = pdlmi(boxExpr, ">=", UseFullBoxPreorder=true);
    boxApplied = pdlmi(boxExpr, ">=").useFullBox();

    testCase.verifyEqual(box.FullBoxOrder, [2 2]);
    testCase.verifyEqual(boxApplied.FullBoxOrder, [2 2]);
end

function test_explicit_absolute_orders_retained_while_insufficient(testCase)
    % Explicit absolute orders are retained, while insufficient orders fail.
    expr = pdvar(1, {[0 1]}, "symmetric", Degree=4);
    explicit = testCase.verifyWarning(@() pdlmi(expr, ">=", FullBoxOrder=3), ...
        "pdlmi:ImplicitUseFullBoxPreorder");
    applied = pdlmi(expr, ">=").useFullBox(2);

    testCase.verifyTrue(explicit.UseFullBoxPreorder);
    testCase.verifyEqual(explicit.FullBoxOrder, 3);
    testCase.verifyEqual(applied.FullBoxOrder, 2);
    testCase.verifyError(@() pdlmi(expr, ">=", FullBoxOrder=1), ...
        "pdlmi:FullBoxOrderTooLow");
    base = pdlmi(expr, ">=");
    testCase.verifyError(@() base.useFullBox(1), ...
        "pdlmi:FullBoxOrderTooLow");
    testCase.verifyError(@() base.useFullBox(1.5), ...
        "pdlmi:InvalidFullBoxOrder");
end

function test_odd_interval_certificates_repeat_scalar_endpoint(testCase)
    % Odd interval certificates repeat scalar endpoint blocks per matrix entry.
    P = pdvar(3, 2, {[0 1]}, "full", Degree=1);
    C = constructWithWarning(testCase, @() pdlmi(P, ">=", ...
        UseFullBoxPreorder=true));
    coeffs = P.coeffs(1);

    testCase.verifyEqual(numel(C.Constraints), 6 * 4);
    psdIdx = reshape((0:5)' * 4 + [1 2], 1, []);
    testCase.verifyEqual(psdDimensionsAt(C, psdIdx), ones(1, 12));
    veriDisGraVar(testCase, C, psdIdx);
    for entry = 1:6
        base = (entry - 1) * 4;
        targetIds = [getvariables(coeffs{1, 1}(entry)), ...
            getvariables(coeffs{1, 2}(entry))];
        for label = 1:2
            metadata = struct(C.Constraints{base + 2 + label});
            matched = intersect(getvariables(metadata.List{1}), targetIds);
            testCase.verifyEqual(matched, targetIds(label));
        end
    end
end

function test_each_cell_rate_row_entry_owns(testCase)
    % Each cell/rate-row/entry owns its two scalar odd-degree Gram blocks.
    P = pdvar(2, 1, {[0 1 2]}, "full", Degree=2, ...
        RateBounds=[-1 1]);
    D = rhodiff(P);
    C = constructWithWarning(testCase, @() pdlmi(D, "<=", ...
        UseFullBoxPreorder=true));

    % 2 cells * 2 rows * 2 entries * (2 PSD + 2 identities).
    testCase.verifyEqual(size(D.coeffs(1)), [2 2]);
    testCase.verifyEqual(numel(C.Constraints), 32);
    psdIdx = reshape((0:7)' * 4 + [1 2], 1, []);
    testCase.verifyEqual(psdDimensionsAt(C, psdIdx), ones(1, 16));
    veriDisGraVar(testCase, C, psdIdx);
end

function test_semidefinite_mode_still_lifts_matrix_dimension(testCase)
    % Semidefinite mode still lifts the matrix dimension into each Gram block.
    P = pdvar(2, {[0 1]}, "symmetric", Degree=2);
    C = pdlmi(P, ">=", UseFullBoxPreorder=true);

    testCase.verifyEqual(numel(C.Constraints), 5);
    testCase.verifyEqual(psdDimensionsAt(C, [1 2]), [4 2]);
end

function test_each_gram_block_prod_order_mask(testCase)
    % Each Gram block uses prod(order-mask+1) in repository mask order.
    grid = {[0 1], [10 20]};
    P = pdvar(2, grid, "symmetric", Degree=[1 4]);
    default = pdlmi(P, ">=", UseFullBoxPreorder=true);
    explicit = testCase.verifyWarning(@() pdlmi(P, ">=", FullBoxOrder=[2; 3]), ...
        "pdlmi:ImplicitUseFullBoxPreorder");

    testCase.verifyEqual(default.FullBoxOrder, [1 2]);
    testCase.verifyEqual(psdDimensionsAt(default, 1:4), [12 8 6 4]);
    testCase.verifyEqual(numel(default.Constraints), 4 + 15);
    testCase.verifyEqual(explicit.FullBoxOrder, [2 3]);
    testCase.verifyEqual(psdDimensionsAt(explicit, 1:4), [24 18 16 12]);
    testCase.verifyEqual(numel(explicit.Constraints), 4 + 35);

    direct = P >= 0;
    testCase.verifyError(@() direct.useFullBox([0 2]), ...
        "pdlmi:FullBoxOrderTooLow");
    bad = {[], [1 2 3], [1 2; 3 4], -1, 0.5, Inf, NaN};
    for k = 1:numel(bad)
        testCase.verifyError(@() direct.useFullBox(bad{k}), ...
            "pdlmi:InvalidFullBoxOrder");
    end
end

function test_masks_order_mask_below_zero_absent(testCase)
    % Masks with order-mask below zero are absent in either axis orientation.
    grid = {[0 1], [10 20]};
    firstConstant = pdlmi( ...
        pdvar(1, grid, Degree=[0 4]), ">=", ...
        UseFullBoxPreorder=true);
    secondConstant = pdlmi( ...
        pdvar(1, grid, Degree=[4 0]), ">=", ...
        UseFullBoxPreorder=true);

    testCase.verifyEqual(firstConstant.FullBoxOrder, [0 2]);
    testCase.verifyEqual(secondConstant.FullBoxOrder, [2 0]);
    testCase.verifyEqual(psdDimensionsAt(firstConstant, 1:2), [3 2]);
    testCase.verifyEqual(psdDimensionsAt(secondConstant, 1:2), [3 2]);
    testCase.verifyEqual(numel(firstConstant.Constraints), 2 + 5);
    testCase.verifyEqual(numel(secondConstant.Constraints), 2 + 5);
end

function dims = psdDimensionsAt(C, indices)
    dims = zeros(size(indices));
    for k = 1:numel(indices)
        metadata = struct(C.Constraints{indices(k)});
        dims(k) = size(metadata.List{1}, 1);
    end
end

function veriDisGraVar(testCase, C, indices)
    % Scalar certificate blocks remain independent across every target slice.
    vars = cell(size(indices));
    for k = 1:numel(indices)
        metadata = struct(C.Constraints{indices(k)});
        vars{k} = getvariables(metadata.List{1});
    end
    for a = 1:numel(vars)
        for b = (a + 1):numel(vars)
            testCase.verifyEmpty(intersect(vars{a}, vars{b}));
        end
    end
end

function out = constructWithWarning(testCase, fun)
    % Retain the wrapper while asserting entry-wise dispatch is visible.
    out = [];
    testCase.verifyWarning(@construct, "pdlmi:ElementwiseInequality");

    function construct
        out = fun();
    end
end
