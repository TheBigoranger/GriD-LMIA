function tests = test_unsupported_operations
    % Direct pdbase objects reject matrix operations with no cell-wise meaning.
    tests = functiontests(localfunctions);
end

function test_permute_ipermute_circshift_kron_raise_unsupported_operation(testCase)
    A = pdbase({[0 1]}, [2 3], 0);
    testCase.verifyError(@() permute(A, [2 1]), "pdbase:UnsupportedOperation");
    testCase.verifyError(@() ipermute(A, [2 1]), "pdbase:UnsupportedOperation");
    testCase.verifyError(@() circshift(A, 1), "pdbase:UnsupportedOperation");
    testCase.verifyError(@() kron(A, A), "pdbase:UnsupportedOperation");
end

function test_ordering_and_power_operators_raise_unsupported_operator(testCase)
    A = pdbase({[0 1]}, [2 2], 0);
    testCase.verifyError(@() A < A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A > 1, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A ~= A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A .^ 2, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A ^ 2, "pdbase:UnsupportedOperator");
end

function test_division_and_times_need_one_object_and_a_scalar(testCase)
    A = pdbase({[0 1]}, [2 2], 0);
    testCase.verifyError(@() A / A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() 2 / A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A ./ [1 2], "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A / 0, "pdbase:InvalidDivisor");
    testCase.verifyError(@() A / Inf, "pdbase:InvalidDivisor");
    testCase.verifyError(@() A / (1+1i), "pdbase:InvalidDivisor");
    testCase.verifyError(@() A \ A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A .\ A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A .* A, "pdbase:UnsupportedOperator");
    testCase.verifyError(@() A .* [1 2], "pdbase:UnsupportedOperator");
end


function test_size_dimension_arguments_are_validated(testCase)
    A = pdbase({[0 1]}, [2 3], 0);
    testCase.verifyEqual(size(A, 1), 2);
    testCase.verifyEqual(size(A, 3), 1);
    testCase.verifyEqual(size(A, [1 2 3]), [2 3 1]);
    [m, n] = size(A, 1, 2);
    testCase.verifyEqual([m n], [2 3]);
    for bad = {0, 1.5, -1, NaN, Inf, "a", {}}
        testCase.verifyError(@() size(A, bad{1}), "pdbase:InvalidDimension");
    end
end