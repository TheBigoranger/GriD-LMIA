function tests = test_double_entry
    % Single-precision inputs enter pdmat as double and never downcast.
    tests = functiontests(localfunctions);
end

function test_single_grid_vectors_become_double(testCase)
    A = pdmat({single([0 .5 1])}, {{1, 2}, {2, 3}}, Degree=1);
    testCase.verifyClass(A.GridInfo.Vectors{1}, "double");
    testCase.verifyClass(A.GridInfo.Points, "double");
end

function test_single_function_output_fits_exact_linear_data(testCase)
    % r is exactly linear; its Bernstein controls on [0 1 3] are the nodes.
    A = pdmat({[0 1 3]}, @(r) single(r), Degree=1);
    c1 = A.coeffs(1);
    c2 = A.coeffs(2);
    testCase.verifyClass(c1{1}, "double");
    testCase.verifyEqual([c1{:}, c2{:}], [0 1 1 3], AbsTol=1e-6);
    F = pdmat({[0 1]}, @(r) single([r 2]));
    testCase.verifyClass(F.evaluate(.5), "double");
end

function test_mixed_single_and_double_leaves_are_double(testCase)
    A = pdmat({[0 1]}, {{single(1), 2}}, Degree=1);
    c = A.coeffs(1);
    testCase.verifyClass(c{1}, "double");
    testCase.verifyClass(c{2}, "double");
    B = pdmat({[0 1]}, {{1/3, 2/3}}, Degree=1);
    for out = {B + single(1), single(2) * B, B * single(2), [B, single(1)]}
        d = out{1}.coeffs(1);
        testCase.verifyClass(d{1}, "double");
    end
    S = B * single(3);
    s = S.coeffs(1);
    testCase.verifyEqual(s{1}, 1, AbsTol=1e-15);   % 3*(1/3) in double precision
end