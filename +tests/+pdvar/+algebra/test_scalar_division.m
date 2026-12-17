function tests = test_scalar_division
    % Scalar division and element-wise scaling of pdvar decisions.
    tests = functiontests(localfunctions);
end

function test_division_forms_scale_affine_coefficients(testCase)
    P = pdvar(2, {[0 1]}, "symmetric", Degree=1);
    c0 = P.coeffs(1);
    base = full(getbase(c0{1}));
    forms = {P / 4, P ./ 4, 4 \ P, 4 .\ P, P .* 0.25, 0.25 .* P};
    for k = 1:numel(forms)
        testCase.verifyClass(forms{k}, "pdvar");
        ck = forms{k}.coeffs(1);
        scaled = full(getbase(ck{1}));
        testCase.verifyEqual(scaled, base / 4, AbsTol=1e-15);
    end
end

function test_invalid_divisors_and_operators_error(testCase)
    P = pdvar(2, {[0 1]}, "symmetric");
    testCase.verifyError(@() P / 0, "pdvar:InvalidDivisor");
    testCase.verifyError(@() P / P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P \ P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P ./ P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P .\ 2, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() 0 \ P, "pdvar:InvalidDivisor");
    testCase.verifyError(@() P .* P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P < P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P > 0, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P ~= P, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P .^ 2, "pdvar:UnsupportedOperator");
    testCase.verifyError(@() P ^ 2, "pdvar:UnsupportedOperator");
end
