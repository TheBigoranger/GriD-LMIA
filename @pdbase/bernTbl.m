function tbl = bernTbl(obj, errId, valFcn, exprFcn, rateVerts, varargin)
    %BERNTBL Build a shared Bernstein coefficient inspection table.
    %
    %   Syntax:
    %     tbl = obj.bernTbl(errId, valFcn, exprFcn, rateVerts)
    %     tbl = obj.bernTbl(errId, valFcn, exprFcn, rateVerts, cellSub)
    %     tbl = obj.bernTbl(errId, valFcn, exprFcn, rateVerts, cellSubs)
    %     tbl = obj.bernTbl(errId, valFcn, exprFcn, rateVerts, "oneLine")
    %
    %   Arguments:
    %     obj       - pdbase-derived object providing cells, labels, and coeffs.
    %     errId     - Identifier for selector or rate-row errors.
    %     valFcn    - Coefficient-to-table-value mapping.
    %     exprFcn   - Coefficient-to-expression-text mapping.
    %     rateVerts - Empty or one row per active rate vertex.
    %     varargin  - Optional one-row or m-by-npar cell selector and
    %                 "oneLine" flag. Repeated rows keep their first use.
    %
    %   Output:
    %     T - Detailed coefficient table or one-line expression table.
    %
    %   Basis text uses alpha=(rho-lo)/(hi-lo). Local labels count powers of
    %   alpha, so label 0 is the lower/left endpoint in every cell. pdmat and
    %   pdvar supply their own coefficient-formatting callbacks.
    %
    %   Example:
    %     tbl = obj.bernTbl("pdmat:InvalidBernTable", @num2str, @string, []);

    [cells, isOneLine] = parseArgs(obj, errId, varargin{:});
    lbls = obj.lbls();
    basis = strings(size(lbls, 1), 1);
    for k = 1:size(lbls, 1)
        if all(obj.Degree == 0)
            basis(k) = "1";
            continue
        end

        loc = lbls(k, :);
        nPar = numel(loc);
        parts = strings(1, nPar);
        for p = 1:nPar
            if nPar == 1
                name = "α";
            else
                name = "α" + string(p);
            end
            parts(p) = oneBasis(name, obj.Degree(p), loc(p));
        end
        basis(k) = strjoin(parts, " * ");
    end
    hasRate = ~isempty(rateVerts);

    if isOneLine
        tbl = oneLine(obj, cells, basis, exprFcn, rateVerts, hasRate, errId);
        return
    end

    % One-line form: one expression per cell (and rate vertex) and matrix row.
    if hasRate
        tbl = rateTbl(obj, cells, lbls, basis, valFcn, rateVerts, errId);
    else
        tbl = ordTbl(obj, cells, lbls, basis, valFcn);
    end
end

function tbl = ordTbl(obj, cells, lbls, basis, valFcn)
    %ORDTBL Emit every matrix row without hiding complete coefficients.
    nMatRow = obj.MatrixSize(1);
    % One term per (cell, label); each term spans one table row per matrix row.
    nTerm = size(cells, 1) * size(lbls, 1);
    nRow = nTerm * nMatRow;
    termIdx = zeros(nRow, 1);
    cellSubs = cell(nRow, 1);
    coeffSubs = cell(nRow, 1);
    locIdx = cell(nRow, 1);
    basisCol = strings(nRow, 1);
    isNode = false(nRow, 1);
    valsCol = cell(nRow, 1);

    % Row order: cells in label order, then Bernstein labels, then matrix rows.
    row = 0;
    term = 0;
    for c = 1:size(cells, 1)
        cellSub = cells(c, :);
        vals = obj.coeffs(cellSub);
        for k = 1:size(lbls, 1)
            term = term + 1;
            [coeffSub, nodeFlag] = coeffInfo(obj, cellSub, lbls(k, :));
            for matRow = 1:nMatRow
                row = row + 1;
                termIdx(row) = term;
                cellSubs{row} = cellSub;
                coeffSubs{row} = coeffSub;
                locIdx{row} = lbls(k, :);
                basisCol(row) = basis(k);
                isNode(row) = nodeFlag;
                valsCol{row} = valFcn(vals{k}(matRow, :));
            end
        end
    end

    % Matrix rows repeat a term's metadata; centre it on the middle row so the display shows it once.
    if nMatRow > 1
        termIdx = ctrMeta(num2cell(termIdx), nMatRow, "number");
        cellSubs = ctrMeta(cellSubs, nMatRow, "subscript");
        coeffSubs = ctrMeta(coeffSubs, nMatRow, "subscript");
        locIdx = ctrMeta(locIdx, nMatRow, "subscript");
        basisCol = ctrMeta(num2cell(basisCol), nMatRow, "quoted");
        isNode = ctrMeta(num2cell(isNode), nMatRow, "logical");
    end

    % Use MATLAB's ordinary table constructor; no pdmat/pdvar operands are passed.
    tbl = table(termIdx, cellSubs, coeffSubs, locIdx, basisCol, isNode, valsCol, ...
        'VariableNames', {'TermIndex', 'CellSubscript', ...
        'CoeffSubscript', 'LocalIndex', 'Basis', ...
        'IsPhysicalNode', 'Value'});
end

function tbl = rateTbl(obj, cells, lbls, basis, valFcn, rateVerts, errId)
    %RATETBL Emit matrix rows inside each cell/rate/coefficient group.
    nVert = size(rateVerts, 1);
    nMatRow = obj.MatrixSize(1);
    % Rate tables add a rate-vertex level between cells and labels.
    nTerm = size(cells, 1) * nVert * size(lbls, 1);
    nRow = nTerm * nMatRow;
    termIdx = zeros(nRow, 1);
    cellSubs = cell(nRow, 1);
    rateIdx = zeros(nRow, 1);
    rateCol = cell(nRow, 1);
    coeffSubs = cell(nRow, 1);
    locIdx = cell(nRow, 1);
    basisCol = strings(nRow, 1);
    isNode = false(nRow, 1);
    valsCol = cell(nRow, 1);

    % Row order: cells, then rate vertices, then labels, then matrix rows.
    row = 0;
    term = 0;
    for c = 1:size(cells, 1)
        cellSub = cells(c, :);
        vals = obj.coeffs(cellSub);
        if ~iscell(vals) || size(vals, 1) ~= nVert
            error(errId, ...
                "Rate-vertex coefficient rows must match the RateBounds vertices.");
        end
        for r = 1:nVert
            for k = 1:size(lbls, 1)
                term = term + 1;
                [coeffSub, nodeFlag] = coeffInfo(obj, cellSub, lbls(k, :));
                for matRow = 1:nMatRow
                    row = row + 1;
                    termIdx(row) = term;
                    cellSubs{row} = cellSub;
                    rateIdx(row) = r;
                    rateCol{row} = rateVerts(r, :);
                    coeffSubs{row} = coeffSub;
                    locIdx{row} = lbls(k, :);
                    basisCol(row) = basis(k);
                    isNode(row) = nodeFlag;
                    valsCol{row} = valFcn(vals{r, k}(matRow, :));
                end
            end
        end
    end

    % Same metadata centring as the ordinary table, including the rate columns.
    if nMatRow > 1
        termIdx = ctrMeta(num2cell(termIdx), nMatRow, "number");
        cellSubs = ctrMeta(cellSubs, nMatRow, "subscript");
        rateIdx = ctrMeta(num2cell(rateIdx), nMatRow, "number");
        rateCol = ctrMeta(rateCol, nMatRow, "subscript");
        coeffSubs = ctrMeta(coeffSubs, nMatRow, "subscript");
        locIdx = ctrMeta(locIdx, nMatRow, "subscript");
        basisCol = ctrMeta(num2cell(basisCol), nMatRow, "quoted");
        isNode = ctrMeta(num2cell(isNode), nMatRow, "logical");
    end

    tbl = table(termIdx, cellSubs, rateIdx, rateCol, coeffSubs, ...
        locIdx, basisCol, isNode, valsCol, ...
        'VariableNames', {'TermIndex', 'CellSubscript', ...
        'RateVertexIndex', 'RateVertex', 'CoeffSubscript', ...
        'LocalIndex', 'Basis', 'IsPhysicalNode', 'Value'});
end

function tbl = oneLine(obj, cells, basis, exprFcn, rateVerts, hasRate, errId)
    %ONELINE Build one expression row per cell and active rate vertex.
    nMatRow = obj.MatrixSize(1);
    if hasRate
        nVert = size(rateVerts, 1);
        nRow = size(cells, 1) * nVert * nMatRow;
        cellSubs = cell(nRow, 1);
        rateIdx = zeros(nRow, 1);
        rateCol = cell(nRow, 1);
        exprs = strings(nRow, 1);

        row = 0;
        for c = 1:size(cells, 1)
            cellSub = cells(c, :);
            vals = obj.coeffs(cellSub);
            if ~iscell(vals) || size(vals, 1) ~= nVert
                error(errId, ...
                    "Rate-vertex coefficient rows must match the RateBounds vertices.");
            end
            for r = 1:nVert
                for matRow = 1:nMatRow
                    row = row + 1;
                    cellSubs{row} = cellSub;
                    rateIdx(row) = r;
                    rateCol{row} = rateVerts(r, :);
                    exprs(row) = rowExpr( ...
                        basis, vals(r, :), exprFcn, matRow);
                end
            end
        end

        % Centre the cell and rate metadata across the matrix rows of each expression.
        if nMatRow > 1
            cellSubs = ctrMeta(cellSubs, nMatRow, "subscript");
            rateIdx = ctrMeta(num2cell(rateIdx), nMatRow, "number");
            rateCol = ctrMeta(rateCol, nMatRow, "subscript");
        end

        tbl = table(cellSubs, rateIdx, rateCol, exprs, ...
            'VariableNames', {'CellSubscript', 'RateVertexIndex', ...
            'RateVertex', 'Expression'});
        return
    end

    % Ordinary one-line form: one expression per cell and matrix row.
    nRow = size(cells, 1) * nMatRow;
    cellSubs = cell(nRow, 1);
    exprs = strings(nRow, 1);
    row = 0;
    for c = 1:size(cells, 1)
        cellSub = cells(c, :);
        vals = obj.coeffs(cellSub);
        for matRow = 1:nMatRow
            row = row + 1;
            cellSubs{row} = cellSub;
            exprs(row) = rowExpr(basis, vals, exprFcn, matRow);
        end
    end

    if nMatRow > 1
        cellSubs = ctrMeta(cellSubs, nMatRow, "subscript");
    end

    tbl = table(cellSubs, exprs, ...
        'VariableNames', {'CellSubscript', 'Expression'});
end

function expr = rowExpr(basis, vals, exprFcn, matRow)
    %ROWEXPR Join one ordered coefficient row into Bernstein expression text.
    terms = strings(1, numel(vals));
    for k = 1:numel(vals)
        val = exprFcn(vals{k}(matRow, :));
        if basis(k) == "1"
            terms(k) = val;
        else
            terms(k) = basis(k) + "*" + val;
        end
    end
    expr = strjoin(terms, " + ");
end

function [coeffSub, nodeFlag] = coeffInfo(obj, cellSub, loc)
    % Map the local Bernstein label back to the global coefficient subscript
    % used by coeffs and physical-node diagnostics.
    if all(obj.Degree == 0)
        coeffSub = ones(size(cellSub));
        nodeFlag = true;
    else
        coeffSub = (cellSub - 1) .* obj.Degree + loc + 1;
        positive = obj.Degree > 0;
        nodeFlag = all(~positive | ...
            mod(coeffSub - 1, max(obj.Degree, 1)) == 0);
    end
end

function col = ctrMeta(values, nMatRow, kind)
    %CTRMETA Show group metadata once beside expanded matrix rows.
    nRow = numel(values);
    text = strings(nRow, 1);
    center = floor(nMatRow / 2) + 1;
    for row = center:nMatRow:nRow
        value = values{row};
        switch kind
            case "number"
                text(row) = string(value);
            case "subscript"
                if isscalar(value)
                    text(row) = "{[" + string(value) + "]}";
                else
                    text(row) = "{" + string(mat2str(value)) + "}";
                end
            case "quoted"
                text(row) = """" + string(value) + """";
            case "logical"
                text(row) = string(mat2str(value));
        end
    end

    % Character table variables render empty rows as whitespace, unlike
    % missing numeric, string, or cell values, which show visible markers.
    col = char(text);
end

function [cells, isOneLine] = parseArgs(obj, errId, varargin)
    %PARSEARGS Normalize the optional cell selector and oneLine flag.
    cells = obj.cells();
    isOneLine = false;
    hasCell = false;

    for k = 1:numel(varargin)
        arg = varargin{k};
        if (isstring(arg) && isscalar(arg)) || (ischar(arg) && isrow(arg))
            if strcmpi(string(arg), "oneLine")
                isOneLine = true;
            else
                error(errId, ...
                    "The only text option supported by bernTable is ""oneLine"".");
            end
        elseif ~hasCell
            cells = normCells(obj, arg);
            hasCell = true;
        else
            error(errId, ...
                "bernTable accepts at most one physical-cell selector and the optional ""oneLine"" mode.");
        end
    end
end

function cells = normCells(obj, arg)
    %NORMCELLS Validate each selector row before stable deduplication.
    nPar = obj.npar();
    if iscell(arg)
        valid = cellfun(@(val) isnumeric(val) && isreal(val) && ...
            isscalar(val) && isfinite(val), arg);
        if any(~valid(:))
            invalidCells(nPar);
        end
        cells = cellfun(@double, arg);
    elseif isnumeric(arg) && isreal(arg) && ismatrix(arg)
        cells = double(arg);
    else
        invalidCells(nPar);
    end

    if isempty(cells) || size(cells, 2) ~= nPar
        invalidCells(nPar);
    end

    % coeffs remains the authority for integer, positive, and range checks.
    for row = 1:size(cells, 1)
        obj.coeffs(cells(row, :));
    end
    cells = unique(cells, "rows", "stable");
end

function invalidCells(nPar)
    %INVALIDCELLS Keep malformed selectors on the shared pdbase contract.
    error("pdbase:InvalidCellSubs", ...
        "cellSubs must be a nonempty m-by-%d numeric matrix or cell array of finite real numeric scalars.", ...
        nPar);
end

function txt = oneBasis(name, deg, idx)
    % Labels count alpha powers, preserving lower-to-upper storage order.
    powOneMinus = deg - idx;
    powAlpha = idx;
    parts = strings(1, 0);
    scale = nchoosek(deg, idx);
    if powOneMinus > 0
        base = "(1-" + name + ")";
        if powOneMinus == 1
            parts(end + 1) = base;
        else
            parts(end + 1) = base + "^" + string(powOneMinus);
        end
    end
    if powAlpha > 0
        if powAlpha == 1
            parts(end + 1) = name;
        else
            parts(end + 1) = name + "^" + string(powAlpha);
        end
    end

    if isempty(parts)
        txt = "1";
    elseif scale == 1
        txt = strjoin(parts, "");
    else
        txt = string(scale) + strjoin(parts, "");
    end
end
