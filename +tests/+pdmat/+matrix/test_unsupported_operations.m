function tests = test_unsupported_operations
    % pdmat rejects operations without cell-wise meaning, with clear identifiers.
    tests = functiontests(localfunctions);
end

function test_shape_operations_raise_unsupported_operation(testCase)
    A = pdmat({[0 1]}, {ones(2, 3), ones(2, 3)}, Degree=1);
    testCase.verifyError(@() permute(A, [2 1]), "pdmat:UnsupportedOperation");
    testCase.verifyError(@() ipermute(A, [2 1]), "pdmat:UnsupportedOperation");
    testCase.verifyError(@() circshift(A, 1), "pdmat:UnsupportedOperation");
    testCase.verifyError(@() kron(A, A), "pdmat:UnsupportedOperation");
end

function test_ordering_and_power_operators_raise_unsupported_operator(testCase)
    A = pdmat({[0 1]}, {1, 2}, Degree=1);
    testCase.verifyError(@() A < A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A > 1, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A ~= A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A .^ 2, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A ^ 2, "pdmat:UnsupportedOperator");
end