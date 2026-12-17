function out = cat(dim, varargin)
    %CAT Concatenate coefficient-backed pdmat blocks along rows or columns.
    %
    %   Syntax:
    %     C = cat(1, A, B)
    %     C = cat(2, A, B)
    %
    %   Arguments:
    %     dim - Concatenation dimension (1 vertical, 2 horizontal).
    %     varargin - Gridded objects and compatible numeric blocks, combined in the given order.
    %
    %   Output:
    %     C - Coefficient-backed pdmat block concatenation.
    %
    %   Output:
    %     C - Coefficient-backed pdmat block concatenation.
    %
    %   Output:
    %     C - Coefficient-backed pdmat block concatenation.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     C = cat(2, A, A);

    % sanity check inputs and select anchor pdmat for metadata
    anchor = sanChk(dim, varargin);

    rb = anchor.pickRateBounds("pdmat:InvalidConcatenation", varargin{:});
    grid = anchor.mergeGrid("pdmat:MixedGrid", varargin{:});
    [data, sz] = catData(dim, varargin, grid, rb);
    deg = max(vertcat(data.Degree), [], 1);

    data = pdbase.elevData(data, deg, grid, "fast");

    nCell = cellfun(@numel, grid) - 1;
    vals = helper.mkNest(nCell, @(subs) catCell(anchor, dim, data, subs));
    continuity = min(vertcat(data.Continuity), [], 1);
    out = mkCoeffObj(grid, vals, deg, rb, [], continuity, [], "fast", ...
        max(arrayfun(@(d) d.NumRateRows, data)));

    if ~isequal(size(out), sz)
        error("pdmat:InvalidConcatenation", "Internal pdmat concatenation size mismatch.");
    end
end

function anchor = sanChk(dim, args)
    %SANCHK Validate cat dimension and select the pdmat metadata anchor.
    if ~isnumeric(dim) || ~isscalar(dim) || dim ~= fix(dim) || dim < 1
        error("pdmat:InvalidConcatenation", "Concatenation dimension must be a positive integer scalar.");
    end
    if dim > 2
        error("pdmat:UnsupportedCatDimension", "pdmat only supports cat along dimensions 1 and 2.");
    end

    anchor = [];
    % The first pdmat operand anchors grid and rate metadata.
    for k = 1:numel(args)
        if isa(args{k}, "pdmat")
            anchor = args{k};
            break
        end
    end
    if isempty(anchor)
        error("pdmat:InvalidConcatenation", ...
            "At least one concatenated value must be a pdmat.");
    end
end

function [data, outSize] = catData(dim, args, grid, rb)
    %CATDATA Promote blocks, broadcast numeric scalars, and infer output size.
    data = repmat(struct( ...
        "MatrixSize", [], ...
        "Degree", [], ...
        "LocalValues", [], ...
        "Continuity", [], ...
        "NumRateRows", []), 1, numel(args));
    raw = cell(1, numel(args));
    sz = zeros(numel(args), 2);
    isScalar = false(1, numel(args));

    % Normalize each operand: pdmat to coefficient data, numeric to a raw block.
    for k = 1:numel(args)
        val = args{k};
        if isa(val, "pdmat")
            data(k) = normOperand(grid, val, [], rb, ...
                "pdmat:InvalidConcatenation");
            sz(k, :) = data(k).MatrixSize;
            % A 1-by-1 pdmat broadcasts like a numeric scalar.
            isScalar(k) = isequal(sz(k, :), [1 1]);
        else
            helper.chk(val, "pdmat:InvalidConcatenation", ...
                "numeric concatenation operand", ...
                "numeric", "floating", "real", "finite", "matrix", "nonempty");
            raw{k} = double(val);   % single blocks enter as double
            sz(k, :) = size(val);
            isScalar(k) = isscalar(val);
        end
    end

    % Horizontal: scalars broadcast to the common row count; rows must match.
    if dim == 2
        vals = sz(~isScalar, 1);
        vals = vals(vals > 0);
        if isempty(vals)
            common = 1;
        else
            common = vals(1);
            if any(vals ~= common)
                error("pdmat:InvalidConcatenation", ...
                    "Concatenated pdmat blocks have incompatible sizes.");
            end
        end
        sz(isScalar, :) = [repmat(common, nnz(isScalar), 1), ones(nnz(isScalar), 1)];
        if any(sz(:, 1) ~= common)
            error("pdmat:InvalidConcatenation", "Horizontal pdmat concatenation requires equal row counts.");
        end
        outSize = [common, sum(sz(:, 2))];
    else
        % Vertical branch: same rule applied to column counts.
        vals = sz(~isScalar, 2);
        vals = vals(vals > 0);
        if isempty(vals)
            common = 1;
        else
            common = vals(1);
            if any(vals ~= common)
                error("pdmat:InvalidConcatenation", ...
                    "Concatenated pdmat blocks have incompatible sizes.");
            end
        end
        sz(isScalar, :) = [ones(nnz(isScalar), 1), repmat(common, nnz(isScalar), 1)];
        if any(sz(:, 2) ~= common)
            error("pdmat:InvalidConcatenation", "Vertical pdmat concatenation requires equal column counts.");
        end
        outSize = [sum(sz(:, 1)), common];
    end

    % Promote numeric blocks to degree-0, C-infinity cell-wise coefficient
    % data, and repeat 1-by-1 pdmat coefficients to their broadcast size.
    for k = 1:numel(args)
        if isa(args{k}, "pdmat") && isScalar(k)
            data(k).LocalValues = pdbase.mapVals(data(k).LocalValues, ...
                @(a) repmat(a, sz(k, :)), grid);
            data(k).MatrixSize = sz(k, :);
        elseif ~isa(args{k}, "pdmat")
            mat = raw{k};
            if isscalar(mat)
                mat = repmat(mat, sz(k, :));
            end
            data(k).MatrixSize = sz(k, :);
            data(k).Degree = zeros(1, numel(grid));
            nCell = cellfun(@numel, grid) - 1;
            data(k).LocalValues = helper.mkNest(nCell, @(~) {mat});
            data(k).Continuity = inf(1, numel(grid));
            data(k).NumRateRows = 0;
        end
    end
end

function coeffs = catCell(anchor, dim, data, subs)
    %CATCELL Concatenate aligned coefficient blocks in one physical cell.
    leaves = cell(1, numel(data));
    for k = 1:numel(data)
        leaves{k} = helper.cellGet(data(k).LocalValues, subs);
    end
    coeffs = anchor.joinRateRows(leaves, ...
        @(parts) builtin("cat", dim, parts{:}), ...
        "pdmat:InvalidCoefficientRows");
end
