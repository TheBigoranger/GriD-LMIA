function tests = test_scalar_object_expansion
    % A 1-by-1 pdmat expands like a numeric scalar in pdvar +, -, cat.
    tests = functiontests(localfunctions);
end

function test_addition_and_subtraction_refine_and_expand(testCase)
    % Cancelling the decision leaves the expanded known part: (1+x)*ones(2).
    P = pdvar(2, {[0 1 3]}, "symmetric", Degree=1);
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    S = P + a1;
    D = a1 - P;
    testCase.verifyEqual(S.MatrixSize, [2 2]);
    testCase.verifyEqual(S.GridInfo.Vectors, {[0 1 2 3]});
    K = value(S - P);
    L = value(D + P);
    for x = [0 0.5 1 2 2.5 3]
        testCase.verifyEqual(K.evaluate(x), (1 + x) * ones(2), AbsTol=1e-12);
        testCase.verifyEqual(L.evaluate(x), (1 + x) * ones(2), AbsTol=1e-12);
    end
end

function test_concatenation_broadcasts_like_numeric_scalars(testCase)
    P = pdvar(2, {[0 1 3]}, "symmetric", Degree=1);
    a1 = pdmat({[0 2 3]}, @(x) 1 + x, Degree=1);
    H = [P, a1];
    V = [P; a1];
    testCase.verifyEqual(H.MatrixSize, [2 3]);
    testCase.verifyEqual(V.MatrixSize, [3 2]);
    known = value(H(:, 3));
    for x = [0 2 3]
        testCase.verifyEqual(known.evaluate(x), (1 + x) * ones(2, 1), AbsTol=1e-12);
    end
end