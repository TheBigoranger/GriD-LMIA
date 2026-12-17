function tests = test_error_messages
    % Error text from shared validation must read as one sentence.
    tests = functiontests(localfunctions);
end

function test_invalid_coefficient_payload_message_is_not_doubled(testCase)
    try
        pdmat({[0 1]}, {{NaN, 1}}, Degree=1);
        message = "";
    catch err
        message = string(err.message);
    end
    testCase.verifyNotEmpty(message);
    testCase.verifyFalse(contains(message, ". must be"));
end