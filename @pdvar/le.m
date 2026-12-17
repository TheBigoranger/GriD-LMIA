function out = le(lhs, rhs)
    %LE Assemble a nonpositive semidefinite or entry-wise constraint.
    %
    %   Syntax:
    %     C = P <= Q
    %     C = P <= 0
    %
    %   Arguments:
    %     lhs - Left operand: gridded object, numeric matrix, or compatible sdpvar.
    %     rhs - Right operand: gridded object, numeric matrix, or compatible sdpvar.
    %
    %   Output:
    %     C - pdlmi wrapper for the residual P - Q <= 0.
    %
    %   A square residual whose coefficients are all Hermitian across every
    %   physical cell and rate row uses semidefinite comparison. Numeric
    %   symmetry uses tolerance 1e-10. Otherwise the entire original residual
    %   is compared entry-wise and pdlmi:ElementwiseInequality is issued once
    %   for the returned pdlmi wrapper. Use C.toYalmip() for YALMIP constraints.
    %
    %   Errors:
    %     pdvar:AmbiguousScalarComparison - an n-by-n (n > 1) operand
    %     compared with a nonzero scalar or 1-by-1 pdmat; write eye(n) for an
    %     LMI shift or ones(n) for an entrywise bound. Zero is allowed.
    %
    %   Example:
    %     P = pdvar(2, {[0 1]}, "symmetric");
    %     C = P <= 0;

    pdbase.chkScalarCmp(lhs, rhs);   % square P >= s (s ~= 0) is ambiguous
    out = pdlmi(lhs - rhs, "<=");
end
