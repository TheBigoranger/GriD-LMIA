function tests = test_scalar_division
    % Scalar division and element-wise scaling of known pdmat data.
    tests = functiontests(localfunctions);
end

function test_division_forms_scale_every_coefficient(testCase)
    A = pdmat({[0 1 3]}, {{2, 4}, {4, 10}}, Degree=1);
    expected = {{1, 2}, {2, 5}};          % hand halved
    forms = {A / 2, A ./ 2, 2 \ A, 2 .\ A, A .* 0.5, 0.5 .* A};
    for k = 1:numel(forms)
        tests.infrastructure.verify_coeff(testCase, forms{k}, 1, expected{1});
        tests.infrastructure.verify_coeff(testCase, forms{k}, 2, expected{2});
    end
end

function test_matrix_payload_and_negative_divisor(testCase)
    A = pdmat({[0 1]}, {{[2 4; 6 8], [10 12; 14 16]}}, Degree=1);
    B = A / -2;
    tests.infrastructure.verify_coeff(testCase, B, 1, {[-1 -2; -3 -4], [-5 -6; -7 -8]});
end

function test_invalid_divisors_and_operands_error(testCase)
    A = pdmat({[0 1]}, {2, 4}, Degree=1);
    testCase.verifyError(@() A / 0, "pdmat:InvalidDivisor");
    testCase.verifyError(@() A / NaN, "pdmat:InvalidDivisor");
    testCase.verifyError(@() A / A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() 3 / A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A \ A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A .\ 2, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() 0 \ A, "pdmat:InvalidDivisor");
    testCase.verifyError(@() A ./ Inf, "pdmat:InvalidDivisor");
    testCase.verifyError(@() A .* A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A < A, "pdmat:UnsupportedOperator");
    testCase.verifyError(@() A ^ 2, "pdmat:UnsupportedOperator");
end