function tf = isequal(varargin)
    %ISEQUAL True when pdmat objects have equivalent coefficient evidence.
    %
    %   Syntax:
    %     tf = isequal(A, B)
    %
    %   Arguments:
    %     varargin - Two or more objects to compare.
    %
    %   Output:
    %     tf - True when normalized coefficient evidence is exactly equal.
    %
    %   Example:
    %     A = pdmat({[0 1]}, @(rho) rho, Degree=1);
    %     B = pdmat({[0 1]}, {0, 1}, Degree=1);
    %     tf = isequal(A, B);

    if nargin < 2
        tf = true;
        return
    end

    ref = varargin{1};
    if ~isa(ref, "pdmat")
        tf = builtin("isequal", varargin{:});
        return
    end

    tf = true;
    for k = 2:nargin
        val = varargin{k};
        if ~isa(val, "pdmat") || ~sameOne(ref, val)
            tf = false;
            return
        end
    end
end

function tf = sameOne(a, b)
    %SAMEONE Compare metadata, then use normalized coefficient evidence.
    if ~(builtin("isequal", a.MatrixSize, b.MatrixSize) && ...
            builtin("isequal", a.ContainsDecision, b.ContainsDecision) && ...
            builtin("isequal", a.NumRateRows, b.NumRateRows) && ...
            builtin("isequal", a.RateBounds, b.RateBounds))
        tf = false;
        return
    end

    % Function-only objects have placeholder LocalValues, so compare their
    % metadata and function handles instead of treating placeholders as evidence.
    if a.SourceSummary ~= "function" && b.SourceSummary ~= "function"
        % Compare coefficient-backed operands after grid and degree alignment.
        try
            grid = a.mergeGrid("pdmat:InvalidEquality", a, b);
            rb = a.pickRateBounds("pdmat:InvalidEquality", a, b);
            ad = normOperand(grid, a, a.MatrixSize, rb, ...
                "pdmat:InvalidEquality");
            bd = normOperand(grid, b, a.MatrixSize, rb, ...
                "pdmat:InvalidEquality");
        catch
            tf = false;
            return
        end

        deg = max(ad.Degree, bd.Degree);
        aligned = pdbase.elevData([ad, bd], deg, grid, "fast");
        tf = valsEqual(aligned(1).LocalValues, aligned(2).LocalValues);
        return
    end

    tf = builtin("isequal", a.Degree, b.Degree) && ...
        builtin("isequal", a.GridInfo.Vectors, b.GridInfo.Vectors) && ...
        builtin("isequal", a.SourceSummary, b.SourceSummary) && ...
        builtin("isequal", a.FunctionHandle, b.FunctionHandle);
end

function tf = valsEqual(a, b)
    %VALSEQUAL Recursively compare numeric coefficient trees with tolerance.
    if iscell(a) || iscell(b)
        if ~(iscell(a) && iscell(b)) || ~isequal(size(a), size(b))
            tf = false;
            return
        end
        tf = true;
        for k = 1:numel(a)
            if ~valsEqual(a{k}, b{k})
                tf = false;
                return
            end
        end
        return
    end

    if ~isequal(size(a), size(b)) || ~isnumeric(a) || ~isnumeric(b)
        tf = false;
        return
    end
    % Relative tolerance without an absolute floor, so tiny-scale data differ.
    scale = max([0; abs(a(:)); abs(b(:))]);
    tf = all(abs(a(:) - b(:)) <= 1e-9 * scale);
end
