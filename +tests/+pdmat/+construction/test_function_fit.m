function tests = test_function_fit
    % Bernstein coefficient fitting of function sources through pdmat.
    tests = functiontests(localfunctions);
end

function test_zero_degree_axis_and_rectangular_tensor_polynomial(testCase)
    % Analytic quadratic controls lock physical widths and zero-degree axes.
    f = @(x, y) [y^2, 2*y+1, -3; 7, -y^2, y];
    A = pdmat({[-4 -1 2], [1 3 8]}, f, Degree=[0 2]);
    nodes = [1 3 8];
    for i = 1:2
        for j = 1:2
            a = nodes(j); b = nodes(j+1);
            expected = {f(0, a), [a*b, a+b+1, -3; 7, -a*b, (a+b)/2], f(0, b)};
            tests.infrastructure.verify_expr(testCase, A.coeffs([i j]), expected);
        end
    end
end

function test_asymmetric_interval_endpoint_certificate(testCase)
    f = pdmat({[-1e16 1]}, @(x) x, Degree=1);
    controls = f.coeffs(1);
    testCase.verifyEqual(controls{2}, 1);
    % The right endpoint is a counterexample to this Direct certificate.
    certificate = f <= 0;
    testCase.verifyFalse(certificate.toYalmip());
end

function test_bilinear_tensor_corner_order(testCase)
    % Bilinear Bernstein controls equal ordered physical corner values.
    A = pdmat({[2 5], [-3 7]}, @(x, y) [x*y, x+2*y], Degree=[1 1]);
    testCase.verifyEqual(A.coeffs([1 1]), ...
        {[-6 -4], [14 16], [-15 -1], [35 19]});
end

function test_unequal_cell_matrix_polynomial(testCase)
    A = pdmat({[0 2 5]}, @(x) [x^2 2*x+3; -x 7], Degree=2);
    expected = {{[0 3;0 7],[0 5;-1 7],[4 7;-2 7]}, ...
        {[4 7;-2 7],[10 10;-3.5 7],[25 13;-5 7]}};
    tests.infrastructure.verify_expr(testCase, A.coeffs(1), expected{1});
    tests.infrastructure.verify_expr(testCase, A.coeffs(2), expected{2});
    testCase.verifyError(@() pdmat({[0 2 5]}, @(x) x, Degree=-1), ...
        "pdmat:InvalidDegree");
end

function test_ill_conditioned_explicit_degree_rejected(testCase)
    testCase.verifyError(@() pdmat({[0 1]}, @(x) x, Degree=30), ...
        "pdmat:UnstableBernsteinFit");
    testCase.verifyError(@() pdmat({[0 1]}, @(x) x, Degree=1030), ...
        "pdmat:UnstableBernsteinFit");
end

function test_malformed_function_samples_are_rejected(testCase)
    % Nonfinite and complex samples must not become coefficients.
    testCase.verifyError(@() pdmat({[0 1]}, @(x) NaN, Degree=1), ?MException);
    testCase.verifyError(@() pdmat({[0 1]}, @(x) 1i*x, Degree=1), ?MException);
end
