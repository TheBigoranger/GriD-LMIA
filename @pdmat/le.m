function out = le(lhs, rhs)
    %LE Build a nonpositive coefficient certificate for known pdmat data.
    %
    %   Syntax:
    %     C = A <= B
    %     C = A <= M
    %
    %   Arguments:
    %     lhs - Left operand: gridded object, numeric matrix, or compatible sdpvar.
    %     rhs - Right operand: gridded object, numeric matrix, or compatible sdpvar.
    %
    %   Output:
    %     C - pdlmi wrapper for the known-data residual A - B <= 0.
    %
    %   Numeric and pdmat operands form a known residual. The returned pdlmi
    %   uses Direct by default; failed numeric certificates are inconclusive.
    %
    %   Errors:
    %     pdmat:AmbiguousScalarComparison - an n-by-n (n > 1) operand
    %     compared with a nonzero scalar or 1-by-1 pdmat; write eye(n) for an
    %     LMI shift or ones(n) for an entrywise bound. Zero is allowed.
    %
    %   Example:
    %     A = pdmat([0 1], {-1, -2}, Degree=1);
    %     C = A <= 0;

    pdbase.chkScalarCmp(lhs, rhs);   % square P >= s (s ~= 0) is ambiguous
    out = pdlmi(lhs - rhs, "<=");
end
