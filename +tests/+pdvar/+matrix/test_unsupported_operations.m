function tests = test_unsupported_operations
    % pdvar rejects operations without cell-wise meaning and malformed options.
    tests = functiontests(localfunctions);
end

function test_unsupported_shape_operations_and_plot(testCase)
    P = pdvar(2, 3, {[0 1]}, Degree=1);
    testCase.verifyError(@() permute(P, [2 1]), "pdvar:UnsupportedOperation");
    testCase.verifyError(@() ipermute(P, [2 1]), "pdvar:UnsupportedOperation");
    testCase.verifyError(@() circshift(P, 1), "pdvar:UnsupportedOperation");
    testCase.verifyError(@() kron(P, P), "pdvar:UnsupportedOperation");
    testCase.verifyError(@() plot(P), "pdvar:UnsupportedPlot");
end

function test_duplicate_degree_and_rate_bounds_are_rejected(testCase)
    testCase.verifyError(@() pdvar(2, {[0 1]}, Degree=1, Degree=2), ...
        "pdvar:DuplicateOption");
    testCase.verifyError(@() pdvar(2, {[0 1]}, RateBounds=[-1 1], ...
        RateBounds=[-5 5]), "pdvar:DuplicateOption");
end


function test_nearly_equal_knots_do_not_create_sliver_cells(testCase)
    % Mirrors the pdmat regression for affine decisions.
    P = pdvar(1, {[0 0.3 1]}, Degree=1);
    Q = pdvar(1, {[0 0.1+0.2 1]}, Degree=1);
    S = P + Q;
    testCase.verifyEqual(numel(S.GridInfo.Vectors{1}), 3);
end