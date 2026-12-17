function tests = test_assignment_and_inputs
    % pdmat rejects decision right-hand sides and missing arguments clearly.
    tests = functiontests(localfunctions);
end

function test_assigning_a_pdvar_or_sdpvar_is_rejected(testCase)
    A = pdmat({[0 1 3]}, {{eye(2), 2*eye(2)}, {2*eye(2), 3*eye(2)}}, Degree=1);
    Q = pdvar(2, {[0 1 3]}, "symmetric");
    testCase.verifyError(@() subsasgn(A, substruct("()", {1, 1}), Q(1, 1)), ...
        "pdmat:UnsupportedAssignment");
    testCase.verifyError(@() subsasgn(A, substruct("()", {1, 1}), sdpvar(1)), ...
        "pdmat:UnsupportedAssignment");
end

function test_missing_arguments_use_package_identifiers(testCase)
    testCase.verifyError(@() pdmat(), "pdmat:InvalidInput");
    testCase.verifyError(@() pdmat({[0 1]}), "pdmat:InvalidInput");
    A = pdmat({[0 1]}, {1, 2}, Degree=1);
    testCase.verifyError(@() evaluate(A), "pdmat:InvalidPoint");
    testCase.verifyError(@() pdlmi(), "pdlmi:InvalidInput");
    testCase.verifyError(@() pdlmi(A), "pdlmi:InvalidInput");
end