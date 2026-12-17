function tests = test_trace
    % Public pdmat.trace behavioral contracts.
    tests = functiontests(localfunctions);
end

function test_square_tensor_maps_with_fixed_and_mixed_rates(testCase)
    % Uneven grid, unequal degrees [1 2], square 3x3 payloads, every rate mode.
    for mode = ["ordinary", "fixed", "mixed"]
        tests.infrastructure.verify_square_trace(testCase, "pdmat", mode);
    end
end

function test_function_only_transform_rejected_without_source_change(testCase)
    % Matching payload size cannot turn exact-only data into coefficients.
    F = pdmat({[0 2 5], [-1 3]}, ...
        @(x,y) [x+y, x-y; x*y, y^2]);
    saved = F.LocalValues;
    testCase.verifyError(@() trace(F), "pdmat:FunctionOnlyAlgebra");
    testCase.verifyEqual(F.LocalValues, saved);
    testCase.verifyEqual(F.evaluate([.5 2]), [2.5 -1.5; 1 4]);
end

function test_all_cells_and_rate_rows(testCase)
    % Compare complete payloads, including symbolic identities and source state.
    tests.infrastructure.verify_transform(testCase, "pdmat", @(x) trace(x));
end

function test_nonsquare_payloads_and_vectors_are_rejected(testCase)
    for sz = {[2 3], [3 2], [1 3], [3 1]}
        s = sz{1};
        A = pdmat({[0 1]}, {{ones(s), 2*ones(s)}}, Degree=1);
        saved = A.LocalValues;
        testCase.verifyError(@() trace(A), "pdmat:InvalidTrace");
        testCase.verifyEqual(A.LocalValues, saved);
    end
end