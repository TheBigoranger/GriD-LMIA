function tests = test_trace
    % Public pdvar.trace behavioral contracts.
    tests = functiontests(localfunctions);
end

function test_square_tensor_uneven_grid_unequal_degrees_with_rates(testCase)
    for mode = ["ordinary", "fixed", "mixed"]
        tests.infrastructure.verify_square_trace(testCase, "pdvar", mode);
    end
end

function test_all_cells_and_rate_rows(testCase)
    % Compare complete payloads, including symbolic identities and source state.
    tests.infrastructure.verify_transform(testCase, "pdvar", @(x) trace(x));
end

function test_nonsquare_payloads_and_vectors_are_rejected(testCase)
    for sz = {[2 3], [3 2], [1 3], [3 1]}
        P = pdvar(sz{1}(1), sz{1}(2), {[0 1 2]}, Degree=1);
        saved = P.LocalValues;
        testCase.verifyError(@() trace(P), "pdvar:InvalidTrace");
        testCase.verifyEqual(P.LocalValues, saved);
    end
end