function tests = test_constructor_validation
    % pdbase constructor input validation beyond the first physical cell.
    tests = functiontests(localfunctions);
end

function test_default_mode_rejects_malformed_later_cells(testCase)
    bad = {{{1, 2}, {3, 4, 5}}, {{1, 2}, {3, NaN}}, {{1, 2}, {3, 4}, {5, 6}}};
    for k = 1:numel(bad)
        testCase.verifyError(@() pdbase({[0 1 2]}, [1 1], 1, bad{k}), ...
            ?MException, sprintf("case %d", k));
    end
    ok = pdbase({[0 1 2]}, [1 1], 1, {{1, 2}, {3, 4}});
    testCase.verifyEqual(ok.coeffs(2), {3, 4});
end

function test_explicit_fast_mode_remains_available(testCase)
    obj = pdbase({[0 1 2]}, [1 1], 1, {{1, 2}, {3, 4}}, ValidationMode="fast");
    testCase.verifyEqual(obj.evaluate(1.5), 3.5);    % midpoint of 3 and 4
end

function test_source_summary_must_be_scalar_text(testCase)
    for bad = {5, [], missing, ["a" "b"]}
        testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, SourceSummary=bad{1}), ...
            "pdbase:InvalidSourceSummary");
    end
    obj = pdbase({[0 1]}, [1 1], 0, SourceSummary='custom');
    testCase.verifyEqual(obj.SourceSummary, "custom");
end

function test_first_position_unknown_option_is_reported_by_name(testCase)
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, Foo=1), "pdbase:UnknownOption");
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, validationmode="fast"), ...
        "pdbase:UnknownOption");
end

function test_logical_options_reject_non_flags(testCase)
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, ContainsDecision=5), ...
        "pdbase:InvalidOptions");
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, ContainsDecision="x"), ...
        "pdbase:InvalidOptions");
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 0, IsContinuous="yes"), ...
        "pdbase:InvalidOptions");
    obj = pdbase({[0 1]}, [1 1], 0, ContainsDecision=1);
    testCase.verifyTrue(obj.ContainsDecision);
end

function test_rate_rows_require_explicit_values(testCase)
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 1, NumRateRows=2, ...
        RateBounds=[-1 1]), "pdbase:InvalidRateBounds");
end

function test_degree_coefficient_count_is_capped(testCase)
    testCase.verifyError(@() pdbase({[0 1]}, [1 1], 1e7), "pdbase:DegreeTooLarge");
    testCase.verifyError(@() pdbase({[0 1], [0 1]}, [1 1], [2000 2000]), ...
        "pdbase:DegreeTooLarge");
end

function test_rate_affine_payload_is_reported_unsupported(testCase)
    leaf = struct("Constant", eye(2), "Rate", {{ones(2)}});
    A = pdbase({[0 1]}, [2 2], 0, {{leaf}}, RateBounds=[-1 1], ...
        ValidationMode="fast");
    testCase.verifyError(@() A.evaluate(.5), "pdbase:UnsupportedRateAffine");
    testCase.verifyError(@() A.elevate(1), "pdbase:UnsupportedRateAffine");
end
function test_explicit_empty_local_values_mean_not_supplied(testCase)
    % Pinned behavior: [] or {} is treated as omitted and gives the zero object.
    for empty = {{}, []}
        A = pdbase({[0 1 2]}, [2 2], 1, empty{1});
        for c = 1:2
            testCase.verifyEqual(A.coeffs(c), {zeros(2), zeros(2)});
        end
        testCase.verifyEqual(A.NumRateRows, 0);
    end
    % pdmat rejects an explicitly empty source instead.
    testCase.verifyError(@() pdmat({[0 1]}, {}, Degree=1), "pdmat:InvalidLocalValues");
    testCase.verifyError(@() pdmat({[0 1]}, [], Degree=1), "pdmat:InvalidSource");
end
