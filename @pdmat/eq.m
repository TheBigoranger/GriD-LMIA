function tf = eq(lhs, rhs)
    %EQ True when two pdmat objects have a zero coefficient difference.
    %
    %   Syntax:
    %     tf = A == B
    %
    %   Arguments:
    %     lhs - Left operand: gridded object, numeric matrix, or compatible sdpvar.
    %     rhs - Right operand: gridded object, numeric matrix, or compatible sdpvar.
    %
    %   Output:
    %     tf - Scalar logical reporting whether A - B is provably zero.
    %
    %   One operand must be pdmat. The other may be pdmat or any finite real
    %   numeric scalar/matrix accepted by subtraction. Mixed pdmat/pdvar
    %   equality remains owned by method-superior pdvar.
    %
    %   Errors:
    %     pdmat:AmbiguousScalarComparison - an n-by-n (n > 1) operand
    %     compared with a nonzero scalar or 1-by-1 pdmat; write eye(n) for an
    %     LMI shift or ones(n) for an entrywise bound. Zero is allowed.
    %
    %   Example:
    %     A = pdmat([0 1], {1, 2}, Degree=1);
    %     B = pdmat([0 1], {1, 2}, Degree=1);
    %     tf = A == B;

    lhsOk = isa(lhs, "pdmat") || isnumeric(lhs);
    rhsOk = isa(rhs, "pdmat") || isnumeric(rhs);
    if ~(lhsOk && rhsOk && (isa(lhs, "pdmat") || isa(rhs, "pdmat")))
        error("pdmat:InvalidEquality", ...
            "pdmat equality requires one pdmat operand and one pdmat or numeric operand.");
    end

    % Subtraction owns numeric promotion, compatibility checks, and alignment.
    pdbase.chkScalarCmp(lhs, rhs);   % square A == s (s ~= 0) is ambiguous
    tf = helper.isZero(lhs - rhs, "obj");
end
