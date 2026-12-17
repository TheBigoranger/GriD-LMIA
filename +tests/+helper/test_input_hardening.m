function tests = test_input_hardening
    % Rejected-input contracts of helper.chk, bernRestrict and rateVerts.
    tests = functiontests(localfunctions);
end

function test_chk_message_keeps_percent_characters(testCase)
    try
        helper.chk(1, "a:b", "100% value", "numeric", "Min", 5);
        message = "";
    catch err
        message = string(err.message);
    end
    testCase.verifyTrue(contains(message, "100% value"));
end

function test_bern_restrict_rejects_invalid_intervals_and_degrees(testCase)
    bad = {{2, NaN, .5}, {3, .7, .2}, {-1, 0, 1}, {2, 0, 1.5}, {2, .3, .3}, {1.5, 0, 1}};
    for k = 1:numel(bad)
        args = bad{k};
        testCase.verifyError(@() helper.bernRestrict(args{:}), ...
            "helper:InvalidRestriction");
    end
    % Hand-derived control: restricting a quadratic to [0, 1/2] gives the
    % de Casteljau midpoint split [c0, (c0+c1)/2, (c0+2c1+c2)/4].
    map = helper.bernRestrict(2, 0, 0.5);
    testCase.verifyEqual(map, [1 0 0; .5 .5 0; .25 .5 .25], AbsTol=1e-15);
end

function test_rate_verts_validates_shape_and_order(testCase)
    testCase.verifyError(@() helper.rateVerts([1 2 3]), "helper:InvalidRateBounds");
    testCase.verifyError(@() helper.rateVerts([2 1]), "helper:InvalidRateBounds");
    testCase.verifyError(@() helper.rateVerts([NaN 1]), "helper:InvalidRateBounds");
    testCase.verifyEqual(helper.rateVerts([-1 1; 0 0]), [-1 0; 1 0]);
    testCase.verifyEmpty(helper.rateVerts([]));
end