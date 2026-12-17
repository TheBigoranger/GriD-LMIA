function chkScalarCmp(lhs, rhs)
    %CHKSCALARCMP Reject an ambiguous square comparison with a nonzero scalar.
    %
    %   Syntax:
    %     pdbase.chkScalarCmp(lhs, rhs)
    %
    %   Arguments:
    %     lhs, rhs - Comparison operands. One side may be a numeric scalar or
    %                a 1-by-1 pdmat; the other a gridded pdmat or pdvar.
    %
    %   Output:
    %     None. Raises <class>:AmbiguousScalarComparison when an n-by-n
    %     object (n > 1) is compared with a scalar that is not identically
    %     zero, because P >= s could mean P >= s*eye(n) (an LMI shift) or
    %     P >= s*ones(n) (an entrywise bound).
    %
    %   Example (reached through public comparisons):
    %     P = pdvar(2, {[0 1]}, "symmetric");
    %     C = P >= eye(2);   % explicit LMI shift; P >= 1 raises the error
    %
    %   Zero scalars, non-square (entrywise) objects and 1-by-1 objects keep
    %   ordinary scalar expansion.

    if isa(lhs, "pdbase") && isScalarOperand(rhs)
        chkPair(lhs, rhs);
    end
    if isa(rhs, "pdbase") && isScalarOperand(lhs)
        chkPair(rhs, lhs);
    end
end

function tf = isScalarOperand(val)
    %ISSCALAROPERAND True for a numeric scalar or a 1-by-1 pdmat operand.
    tf = (isnumeric(val) && isscalar(val)) || ...
        (isa(val, "pdmat") && isequal(val.MatrixSize, [1 1]));
end

function chkPair(obj, scalar)
    %CHKPAIR Raise the ambiguity error for a square object and nonzero scalar.
    sz = obj.MatrixSize;
    if sz(1) ~= sz(2) || sz(1) == 1
        return
    end
    if isnumeric(scalar)
        % Invalid scalars (NaN, Inf, complex) keep the operation-owned errors.
        if ~(isreal(scalar) && isfinite(scalar))
            return
        end
        zero = scalar == 0;
    else
        zero = helper.isZero(scalar, "obj");
    end
    if ~zero
        n = sz(1);
        error(string(class(obj)) + ":AmbiguousScalarComparison", ...
            "Comparing a %dx%d %s with a nonzero scalar is ambiguous: write eye(%d) for an LMI shift or ones(%d) for an entrywise bound.", ...
            n, n, class(obj), n, n);
    end
end