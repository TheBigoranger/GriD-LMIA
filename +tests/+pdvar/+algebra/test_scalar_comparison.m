function tests = test_scalar_comparison
    % Square pdvar comparisons with a nonzero scalar are ambiguous and rejected.
    tests = functiontests(localfunctions);
end

function test_square_nonzero_scalar_comparisons_error(testCase)
    P = pdvar(2, {[0 1 3]}, "symmetric");
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    id = "pdvar:AmbiguousScalarComparison";
    calls = {@() P >= 1, @() P <= -1e-3, @() 2 <= P, @() P == 1, ...
        @() 1 == P, @() P >= a1, @() a1 >= P};
    for k = 1:numel(calls)
        testCase.verifyError(calls{k}, id);
    end
end

function test_zero_scalar_and_explicit_matrices_stay_allowed(testCase)
    P = pdvar(2, {[0 1 3]}, "symmetric");
    z1 = pdmat({[0 1 3]}, {{0, 0}, {0, 0}}, Degree=1);
    for C = {P >= 0, P <= 0, P == 0, P >= z1, P >= eye(2), P <= ones(2)}
        testCase.verifyClass(C{1}, "pdlmi");
    end
end

function test_nonsquare_and_one_by_one_keep_scalar_expansion(testCase)
    state = warning("off", "pdlmi:ElementwiseInequality");
    cleanup = onCleanup(@() warning(state)); %#ok<NASGU>
    Q = pdvar(2, 3, {[0 1]}, Degree=1);
    testCase.verifyClass(Q >= 1, "pdlmi");
    p = pdvar(1, {[0 1]}, Degree=1);
    testCase.verifyClass(p >= 2, "pdlmi");
    testCase.verifyClass(p == 2, "pdlmi");
end