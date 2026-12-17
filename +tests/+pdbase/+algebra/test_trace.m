function tests = test_trace
    % Public pdbase.trace behavioral contracts.
    tests = functiontests(localfunctions);
end

function test_square_tensor_uneven_grid_unequal_degrees_with_rates(testCase)
    % Complete 3x3 payload maps on every cell, with fixed and mixed rate rows.
    for mode = ["ordinary", "fixed", "mixed"]
        tests.infrastructure.verify_square_trace(testCase, "pdbase", mode);
    end
end

function test_all_cells_and_rate_rows(testCase)
    % Compare complete payloads, including symbolic identities and source state.
    tests.infrastructure.verify_transform(testCase, "pdbase", @(x) trace(x));
end

function test_nonsquare_payloads_and_vectors_are_rejected(testCase)
    % MATLAB trace errors for rectangular input, vectors included.
    for sz = {[2 3], [3 2], [1 3], [3 1]}
        s = sz{1};
        obj = pdbase({[0 1]}, s, 0, {{ones(s)}});
        saved = obj.LocalValues;
        testCase.verifyError(@() trace(obj), "pdbase:InvalidTrace");
        testCase.verifyEqual(obj.LocalValues, saved);
    end
    one = pdbase({[0 1]}, [1 1], 0, {{7}});
    testCase.verifyEqual(trace(one).coeffs(1), {7});
end