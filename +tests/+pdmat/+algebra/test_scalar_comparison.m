function tests = test_scalar_comparison
    % Square pdmat comparisons with a nonzero scalar are ambiguous and rejected.
    tests = functiontests(localfunctions);
end

function test_square_nonzero_scalar_comparisons_error(testCase)
    A = pdmat({[0 1 3]}, @(x) [2 + x, 1; 1, 3], Degree=1);
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    id = "pdmat:AmbiguousScalarComparison";
    calls = {@() A >= 1, @() A <= -2, @() 1 <= A, @() 2 >= A, ...
        @() A == 3, @() 3 == A, @() A >= a1, @() a1 <= A};
    for k = 1:numel(calls)
        testCase.verifyError(calls{k}, id);
    end
end

function test_zero_scalar_and_explicit_matrices_stay_allowed(testCase)
    A = pdmat({[0 1 3]}, @(x) [2 + x, 1; 1, 3], Degree=1);
    z1 = pdmat({[0 1 3]}, {{0, 0}, {0, 0}}, Degree=1);
    testCase.verifyClass(A >= 0, "pdlmi");
    testCase.verifyClass(A >= z1, "pdlmi");
    testCase.verifyClass(A >= eye(2), "pdlmi");
    testCase.verifyClass(A >= ones(2), "pdlmi");
    testCase.verifyFalse(A == 0);
end

function test_nonsquare_and_scalar_objects_keep_expansion(testCase)
    state = warning("off", "pdlmi:ElementwiseInequality");
    cleanup = onCleanup(@() warning(state)); %#ok<NASGU>
    B = pdmat({[0 1]}, {{[1 2 3; 4 5 6], [2 3 4; 5 6 7]}}, Degree=1);
    C = B >= 1;
    % Entrywise residual B - 1 by hand: first control [0 1 2; 3 4 5].
    first = C.Residual.coeffs(1);
    testCase.verifyEqual(first{1}, [0 1 2; 3 4 5]);
    s = pdmat({[0 1]}, {{2, 4}}, Degree=1);
    testCase.verifyClass(s >= 1, "pdlmi");
    testCase.verifyTrue(s == pdmat({[0 1]}, {{2, 4}}, Degree=1));
end