function verify_square_trace(testCase, owner, mode)
    %VERIFY_SQUARE_TRACE Check trace of square payloads on an uneven tensor grid.
    % Uneven grid {[0 2 5], [-3 1 6]} with unequal degrees [1 2]; mode selects
    % ordinary data, one fixed derivative row, or mixed-rate rows. Native
    % sum(diag(x)) on the stored source matrices is the independent oracle.
    grid = {[0 2 5], [-3 1 6]};
    bounds = [3 3; -2 5];
    if mode == "fixed", bounds = [3 3; -2 -2]; end
    if owner == "pdvar"
        source = pdvar(3, grid, 'full', Degree=[1 2], RateBounds=bounds);
    elseif owner == "pdmat"
        source = pdmat(grid, @(x, y) [y^2 + x, 3*y + 7, -y; ...
            2*x*y^2 + 1, y - 4, 5 - x*y; x - y, 2*y^2, x*y + 3], ...
            Degree=[1 2], RateBounds=bounds);
    else
        values = cell(1, 2);
        for i = 1:2
            values{i} = cell(1, 2);
            for j = 1:2
                leaf = cell(1, 6);
                for k = 1:6
                    t = 100*i + 10*j + k;
                    leaf{k} = [t, -k*t, j + t^2; i - k, 3*t, -t^2; k, i*j, 7*t - k];
                end
                values{i}{j} = leaf;
            end
        end
        source = pdbase(grid, [3 3], [1 2], values, RateBounds=bounds);
    end
    if mode ~= "ordinary", source = rhodiff(source); end
    saved = source.LocalValues;
    actual = trace(source);
    for i = 1:2
        for j = 1:2
            input = source.coeffs([i j]);
            expected = cellfun(@(x) sum(diag(x)), input, 'UniformOutput', false);
            tests.infrastructure.verify_expr(testCase, actual.coeffs([i j]), expected);
        end
    end
    testCase.verifyEqual(actual.MatrixSize, [1 1]);
    testCase.verifyEqual(source.LocalValues, saved);
    testCase.verifyEqual(actual.GridInfo, source.GridInfo);
    testCase.verifyEqual(actual.Degree, source.Degree);
    testCase.verifyEqual(actual.RateBounds, source.RateBounds);
    testCase.verifyEqual(actual.NumRateRows, source.NumRateRows);
    testCase.verifyEqual(actual.ContainsDecision, source.ContainsDecision);
    testCase.verifyClass(actual, owner);
end