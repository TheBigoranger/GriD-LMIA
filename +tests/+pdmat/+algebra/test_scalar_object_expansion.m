function tests = test_scalar_object_expansion
    % A 1-by-1 pdmat expands like a numeric scalar in +, -, comparisons, cat.
    tests = functiontests(localfunctions);
end

function test_addition_and_subtraction_refine_and_expand(testCase)
    % a(x) = 1 + x on [0 2 3] (degree 1); A(x) = [x^2 1; 2 -x] on [0 1 3] (degree 2).
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    A = pdmat({[0 1 3]}, @(x) [x^2 1; 2 -x], Degree=2);
    M = [1 -2; 3 4];
    forms = {A + a1, a1 + A, A - a1, a1 - A, M + a1, a1 - M};
    oracle = {@(x) [x^2 1; 2 -x] + (1 + x), @(x) (1 + x) + [x^2 1; 2 -x], ...
        @(x) [x^2 1; 2 -x] - (1 + x), @(x) (1 + x) - [x^2 1; 2 -x], ...
        @(x) M + (1 + x), @(x) (1 + x) - M};
    for k = 1:numel(forms)
        testCase.verifyEqual(forms{k}.MatrixSize, [2 2]);
        for x = [0 0.5 1 1.7 2 2.6 3]
            testCase.verifyEqual(forms{k}.evaluate(x), oracle{k}(x), AbsTol=1e-12);
        end
    end
    testCase.verifyEqual(forms{1}.GridInfo.Vectors, {[0 1 2 3]});
end

function test_zero_one_by_one_operand_still_expands(testCase)
    z1 = pdmat({[0 1.5 3]}, {{0, 0}, {0, 0}}, Degree=1);
    A = pdmat({[0 1 3]}, @(x) [x^2 1; 2 -x], Degree=2);
    S = A + z1;
    testCase.verifyEqual(S.MatrixSize, [2 2]);
    testCase.verifyEqual(S.evaluate(2), [4 1; 2 -2], AbsTol=1e-12);
end

function test_concatenation_broadcasts_like_numeric_scalars(testCase)
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    A = pdmat({[0 1 3]}, @(x) [x^2 1; 2 -x], Degree=2);
    H = [A, a1];
    V = [A; a1];
    testCase.verifyEqual(H.MatrixSize, [2 3]);
    testCase.verifyEqual(V.MatrixSize, [3 2]);
    for x = [0 0.5 2 2.5 3]
        testCase.verifyEqual(H.evaluate(x), [x^2 1 1+x; 2 -x 1+x], AbsTol=1e-12);
        testCase.verifyEqual(V.evaluate(x), [x^2 1; 2 -x; 1+x 1+x], AbsTol=1e-12);
    end
end

function test_entrywise_comparison_expands_one_by_one(testCase)
    state = warning("off", "pdlmi:ElementwiseInequality");
    cleanup = onCleanup(@() warning(state)); %#ok<NASGU>
    a1 = pdmat({[0 1]}, @(x) 1 + x, Degree=1);
    B = pdmat({[0 1]}, @(x) [x 2 3; 4 5 6], Degree=1);
    C = B >= a1;
    for x = [0 0.25 1]
        testCase.verifyEqual(C.Residual.evaluate(x), [x 2 3; 4 5 6] - (1 + x), AbsTol=1e-12);
    end
end