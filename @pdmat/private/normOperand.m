function data = normOperand(grid, val, reqSize, rb, errId)
    %NORMOPERAND Normalize an operand into coefficient data on a target grid.
    %
    %   Syntax:
    %     data = normOperand(grid, val, reqSize, rb, errId)
    %
    %   Arguments:
    %     grid    - Target common-refinement grid.
    %     val     - Numeric or coefficient-backed pdmat operand.
    %     reqSize - Required matrix size, or empty to infer it.
    %     rb      - Required RateBounds metadata, or empty when unrestricted.
    %     errId   - Operation-specific validation identifier.
    %
    %   Output:
    %     data - Normalized size, degree, LocalValues, and continuity metadata.
    %
    %   Example (called from an @pdmat method):
    %     grid = {[0 1]};
    %     data = normOperand(grid, 2, [1 1], [], ...
    %         "pdmat:InvalidOperand");
    %     data.MatrixSize
    %
    %   Numeric operands become degree-0 coefficient data on grid. Coefficient-
    %   backed pdmat operands are reused directly when their grid already matches
    %   grid, or re-expressed on grid for same-bound common-refinement algebra.

    info = helper.mkGrid(grid, "pdmat");

    if isa(val, "pdmat")
        % Function-only objects carry exact evaluators, not Bernstein evidence.
        if val.SourceSummary == "function"
            error("pdmat:FunctionOnlyAlgebra", ...
                "Function-backed pdmat objects need explicit Bernstein coefficient evidence for this operation.");
        end
        % A 1-by-1 pdmat expands like a numeric scalar (applied below).
        expand = ~isempty(reqSize) && isequal(val.MatrixSize, [1 1]) && ...
            ~isequal(reqSize, [1 1]);
        if ~isempty(reqSize) && ~isequal(val.MatrixSize, reqSize) && ~expand
            error(errId, "pdmat matrix sizes are incompatible for this operation.");
        end
        if ~isempty(val.RateBounds) && ...
                (isempty(rb) || ~isequal(rb, val.RateBounds))
            error(errId, "pdmat operands must have matching RateBounds.");
        end
        data.MatrixSize = val.MatrixSize;
        data.Degree = val.Degree;
        data.NumRateRows = val.NumRateRows;

        same = numel(info.Vectors) == numel(val.GridInfo.Vectors);
        if same
            for k = 1:numel(info.Vectors)
                same = same && isequal(info.Vectors{k}, val.GridInfo.Vectors{k});
            end
        end
        if same
            data.LocalValues = val.LocalValues;
        elseif data.NumRateRows ~= 0
            error(errId, ...
                "Rate-vertex pdmat operands require matching physical grids.");
        else
            data.LocalValues = helper.refineVals(info, val);
        end
        data.Continuity = val.Continuity;
        if expand
            data.LocalValues = expandScalar(data.LocalValues, reqSize);
            data.MatrixSize = reqSize;
        end
        return
    end

    % Numeric operands are constant over every physical cell on the target grid.
    helper.chk(val, errId, "numeric operand", ...
        "numeric", "floating", "real", "finite", "matrix", "nonempty");

    if isa(val, "single")
        val = double(val);   % mixed single/double operands never downcast
    end
    if isempty(reqSize)
        mat = val;
    elseif isscalar(val)
        mat = repmat(val, reqSize);
    elseif isequal(size(val), reqSize)
        mat = val;
    else
        error(errId, "Numeric operand size is incompatible for this operation.");
    end

    data.MatrixSize = size(mat);
    data.Degree = zeros(1, numel(grid));
    nCell = info.NumNodes - 1;
    data.LocalValues = helper.mkNest(nCell, @(~) {mat});
    data.Continuity = inf(1, numel(grid));
    data.NumRateRows = 0;
end

function vals = expandScalar(vals, sz)
    %EXPANDSCALAR Repeat every 1-by-1 coefficient of a nested tree to size sz.
    % Kept in sync with @pdvar/private/normOperand.m.
    if iscell(vals)
        vals = cellfun(@(v) expandScalar(v, sz), vals, UniformOutput=false);
    else
        vals = repmat(vals, sz);
    end
end
