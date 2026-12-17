function tests = test_norm_cont
    % Public helper.normCont contracts shared by pdmat and pdvar.
    tests = functiontests(localfunctions);
end

function test_scalar_expands_and_saturates_per_direction(testCase)
    % Orders at or above the degree, and single-cell axes, become Inf.
    c = helper.normCont(1, 2, [3 1], [3 2], "pdmat");
    testCase.verifyEqual(c, [1 Inf]);
    c = helper.normCont(3, 2, [3 4], [3 5], "pdvar");
    testCase.verifyEqual(c, [Inf 3]);
end

function test_vector_request_is_kept_per_axis(testCase)
    c = helper.normCont([0 2 Inf], 3, [2 2 2], [4 4 4], "pdmat");
    testCase.verifyEqual(c, [0 2 Inf]);
end

function test_validation_only_call_skips_saturation(testCase)
    c = helper.normCont([1 2], 2, [], [], "pdmat");
    testCase.verifyEqual(c, [1 2]);
end

function test_invalid_requests_use_owner_identifier(testCase)
    bad = {-1, 1.5, NaN, [], "a", [1 2 3], [1 2; 3 4]};
    for k = 1:numel(bad)
        testCase.verifyError(@() helper.normCont(bad{k}, 2, [2 2], [2 2], "pdmat"), ...
            "pdmat:InvalidContinuity");
        testCase.verifyError(@() helper.normCont(bad{k}, 2, [2 2], [2 2], "pdvar"), ...
            "pdvar:InvalidContinuity");
    end
end