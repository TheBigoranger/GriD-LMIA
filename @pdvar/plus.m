function out = plus(lhs, rhs)
    %PLUS Add pdvar affine coefficient expressions.
    %
    %   Syntax:
    %     C = P + Q
    %     C = P + M
    %     C = M + P
    %
    %   Arguments:
    %     lhs - Left operand: gridded object, numeric matrix, or compatible sdpvar.
    %     rhs - Right operand: gridded object, numeric matrix, or compatible sdpvar.
    %
    %   Output:
    %     C - pdvar affine expression after grid, degree, and rate-row
    %         alignment.
    %
    %   Example:
    %     P = pdvar(2, {[0 1]});
    %     C = P + eye(2);

    zeroVal = [];
    if isa(lhs, "pdvar") && isa(rhs, "pdvar")
        if helper.isZero(lhs, "obj")
            zeroVal = lhs;
            out = rhs;
        elseif helper.isZero(rhs, "obj")
            zeroVal = rhs;
            out = lhs;
        end
    elseif isa(lhs, "pdvar") && isa(rhs, "pdmat") && helper.isZero(rhs, "obj")
        zeroVal = rhs;
        out = lhs;
    elseif isa(lhs, "pdmat") && isa(rhs, "pdvar") && helper.isZero(lhs, "obj")
        zeroVal = lhs;
        out = rhs;
    end

    % The identity fast path must still enforce ordinary addition compatibility.
    if ~isempty(zeroVal)
        % Rule shared with pdmat: only active rate rows disable the shortcut.
        % A size change from 1-by-1 pdmat expansion must reach affineBinOp.
        if zeroVal.NumRateRows ~= 0 || out.NumRateRows ~= 0 || ...
                (~isequal(zeroVal.MatrixSize, out.MatrixSize) && ...
                isa(zeroVal, "pdmat") && isequal(zeroVal.MatrixSize, [1 1]))
            zeroVal = [];
        end
    end
    if ~isempty(zeroVal)
        if ~isequal(zeroVal.MatrixSize, out.MatrixSize)
            error("pdvar:InvalidAddition", ...
                "pdvar operand matrix sizes are incompatible for this operation.");
        end
        rb = out.pickRateBounds("pdvar:InvalidAddition", zeroVal, out);
        grid = out.mergeGrid("pdvar:MixedGrid", zeroVal, out);
        % A finer zero grid or changed rate bounds must reach affineBinOp.
        if isequal(grid, out.GridInfo.Vectors) && isequal(rb, out.RateBounds)
            return
        end
    end
    if isa(lhs, "pdvar") && helper.isZero(rhs, "add", lhs.MatrixSize)
        out = lhs;
        return
    end
    if isa(rhs, "pdvar") && helper.isZero(lhs, "add", rhs.MatrixSize)
        out = rhs;
        return
    end

    out = affineBinOp(lhs, rhs, @(a, b) a + b, "pdvar:InvalidAddition");
end
