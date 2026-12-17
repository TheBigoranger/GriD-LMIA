function out = plus(lhs, rhs)
    %PLUS Add coefficient-backed pdmat objects and numeric constants.
    %
    %   Syntax:
    %     C = A + B
    %     C = A + M
    %     C = M + A
    %
    %   Arguments:
    %     lhs - Left operand: gridded object, numeric matrix, or compatible sdpvar.
    %     rhs - Right operand: gridded object, numeric matrix, or compatible sdpvar.
    %
    %   Output:
    %     C - Coefficient-backed pdmat sum after grid and degree alignment.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     C = A + 3;

    % Zero and cancellation shortcuts cannot supply missing coefficient evidence.
    if (isa(lhs, "pdmat") && lhs.SourceSummary == "function") || ...
            (isa(rhs, "pdmat") && rhs.SourceSummary == "function")
        error("pdmat:FunctionOnlyAlgebra", ...
            "Function-backed pdmat objects need explicit Bernstein coefficient evidence for this operation.");
    end

    if isa(lhs, "pdmat") && isa(rhs, "pdmat")
        zeroVal = [];
        if helper.isZero(lhs, "obj")
            zeroVal = lhs;
            out = rhs;
        elseif helper.isZero(rhs, "obj")
            zeroVal = rhs;
            out = lhs;
        end

        % The identity fast path must still enforce ordinary addition compatibility.
        if ~isempty(zeroVal)
            % A size change from 1-by-1 expansion must reach knownBinOp.
            if zeroVal.NumRateRows ~= 0 || out.NumRateRows ~= 0 || ...
                    (~isequal(zeroVal.MatrixSize, out.MatrixSize) && ...
                    (isequal(zeroVal.MatrixSize, [1 1]) || isequal(out.MatrixSize, [1 1])))
                zeroVal = [];
            end
        end
        if ~isempty(zeroVal)
            if ~isequal(zeroVal.MatrixSize, out.MatrixSize)
                error("pdmat:InvalidAddition", ...
                    "pdmat matrix sizes are incompatible for this operation.");
            end
            rb = zeroVal.pickRateBounds("pdmat:InvalidAddition", zeroVal, out);
            grid = zeroVal.mergeGrid("pdmat:MixedGrid", zeroVal, out);
            % A finer zero grid or changed rate bounds must reach knownBinOp.
            if isequal(grid, out.GridInfo.Vectors) && isequal(rb, out.RateBounds)
                return
            end
        end
    end
    if isa(lhs, "pdmat") && helper.isZero(rhs, "add", lhs.MatrixSize)
        out = lhs;
        return
    end
    if isa(rhs, "pdmat") && helper.isZero(lhs, "add", rhs.MatrixSize)
        out = rhs;
        return
    end

    out = knownBinOp(lhs, rhs, @(a, b) a + b, "pdmat:InvalidAddition");
end
