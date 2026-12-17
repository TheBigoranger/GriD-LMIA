function tests = test_resolve_cont
    % Public helper.resolveCont: shared continuity propagation rule.
    tests = functiontests(localfunctions);
end

function test_missing_request_infers_every_order(testCase)
    % Cubic C2 data on [0 1 3] (independent hand-built Bernstein controls).
    vals = {{0, 1, 3, 6}, {6, 12, 22, 40}};
    c = helper.resolveCont(vals, {[0 1 3]}, 3, []);
    testCase.verifyEqual(c, 2);
end

function test_lost_bound_recovers_only_c0(testCase)
    % A propagated -1 is raised to C0 only, never to the higher orders.
    vals = {{0, 1, 3, 6}, {6, 12, 22, 40}};
    c = helper.resolveCont(vals, {[0 1 3]}, 3, -1);
    testCase.verifyEqual(c, 0);
end

function test_discontinuous_data_keeps_lost_bound(testCase)
    vals = {{0, 1, 3, 6}, {7, 12, 22, 40}};
    c = helper.resolveCont(vals, {[0 1 3]}, 3, -1);
    testCase.verifyEqual(c, -1);
end

function test_nonnegative_request_is_returned_unchanged(testCase)
    vals = {{0, 1, 3, 6}, {7, 12, 22, 40}};
    c = helper.resolveCont(vals, {[0 1 3]}, 3, 1);
    testCase.verifyEqual(c, 1);
end

function test_per_axis_recovery_touches_only_lost_axes(testCase)
    % Degrees [1 0]: axis 1 matches at its seam (C0); axis 2 jumps in the
    % second row of cells (3 vs 4), so a [-1 -1] request recovers [0 -1].
    vals = {{{1, 2}, {1, 2}}, {{2, 3}, {2, 4}}};
    c = helper.resolveCont(vals, {[0 1 2], [0 1 2]}, [1 0], [-1 -1]);
    testCase.verifyEqual(c, [0 -1]);
end