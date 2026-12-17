function out = minus(lhs, rhs)
    %MINUS Subtract pdvar affine coefficient expressions.
    %
    %   Syntax:
    %     C = P - Q
    %     C = P - M
    %     C = M - P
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
    %     C = eye(2) - P;

    if isa(lhs, "pdvar") && (isa(rhs, "pdvar") || isa(rhs, "pdmat")) && ...
            helper.isZero(rhs, "obj") && ...
            lhs.NumRateRows == 0 && rhs.NumRateRows == 0 && ...
            ~(isa(rhs, "pdmat") && isequal(rhs.MatrixSize, [1 1]) && ...
            ~isequal(lhs.MatrixSize, [1 1]))
        % The identity fast path must still enforce ordinary subtraction compatibility.
        if ~isequal(rhs.MatrixSize, lhs.MatrixSize)
            error("pdvar:InvalidSubtraction", ...
                "pdvar operand matrix sizes are incompatible for this operation.");
        end
        rb = lhs.pickRateBounds("pdvar:InvalidSubtraction", rhs, lhs);
        grid = lhs.mergeGrid("pdvar:MixedGrid", rhs, lhs);
        % A finer zero grid or changed rate bounds must reach affineBinOp.
        if isequal(grid, lhs.GridInfo.Vectors) && isequal(rb, lhs.RateBounds)
            out = lhs;
            return
        end
    end
    if isa(lhs, "pdvar") && helper.isZero(rhs, "add", lhs.MatrixSize)
        out = lhs;
        return
    end
    if isa(lhs, "pdvar") && isa(rhs, "pdvar") && isequal(lhs, rhs)
        out = zeroObj(lhs.GridInfo.Vectors, lhs.MatrixSize);
        return
    end

    out = affineBinOp(lhs, rhs, @(a, b) a - b, "pdvar:InvalidSubtraction");
end
