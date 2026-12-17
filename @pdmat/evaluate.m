function val = evaluate(obj, pt)
    %EVALUATE Evaluate pdmat data at one parameter point.
    %
    %   Syntax:
    %     val = evaluate(obj, pt)
    %     val = obj.evaluate(pt)
    %
    %   Arguments:
    %     obj - pdmat object to evaluate.
    %     pt  - In-bounds point with one coordinate per parameter.
    %
    %   Output:
    %     val - Numeric matrix value for ordinary or exact function data.
    %           Rate-row data returns a 1-by-N cell array, including N=1.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 3}, Degree=1);
    %     val = A.evaluate(0.25);

    if nargin < 2
        error("pdmat:InvalidPoint", "evaluate requires an evaluation point.");
    end
    if isempty(obj.FunctionHandle)
        % Coefficient-backed data uses the same row-aware reconstruction as
        % pdbase and pdvar; only exact function sources remain class-specific.
        val = evaluate@pdbase(obj, pt);
        return
    end

    pt = helper.chk(pt, "pdmat:InvalidPoint", ...
        "evaluation point", ...
        "numeric", "real", "vector", "finite", "Numel", obj.npar());
    pt = reshape(double(pt), 1, []);
    bounds = obj.GridInfo.Bounds;
    if any(pt < bounds(:, 1).') || any(pt > bounds(:, 2).')
        error("pdmat:PointOutOfBounds", ...
            "Evaluation point must lie inside the pdmat grid bounds.");
    end
    val = evalHandle(obj, pt);
end

function val = evalHandle(obj, pt)
    %EVALHANDLE Evaluate the exact source and enforce its stored matrix size.
    args = num2cell(pt);
    try
        raw = obj.FunctionHandle(args{:});
    catch err
        error("pdmat:InvalidFunctionValue", ...
            "Function handle failed during evaluation: %s", err.message);
    end

    got = scanMats({raw}, "pdmat:InvalidFunctionValue", ...
        "pdmat coefficient payload");
    if ~isequal(got, obj.MatrixSize)
        error("pdmat:InvalidFunctionValue", ...
            "Function handle must return the pdmat matrix size during evaluation.");
    end
    val = double(raw);   % exact sources report double like coefficient data
end
