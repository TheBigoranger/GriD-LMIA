function out = mpower(a, b)
    %MPOWER Reject an unsupported operator on gridded objects.
    %
    %   Syntax:
    %     out = mpower(a, b)
    %     out = a ^ b
    %
    %   Arguments:
    %     a, b - Operands, at least one a pdmat or pdvar object.
    %
    %   Output:
    %     This operator is not supported; it always raises an error.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     try, A ^ A; catch err, disp(err.identifier), end
    %
    %   Use <=, >= or == to build a pdlmi; other relations and powers have
    %   no cell-wise Bernstein meaning and fail explicitly.

    out = [];
    prefix = opClass(a, b);
    error(prefix + ":UnsupportedOperator", ...
        "The operator %s is not supported for gridded %s objects.", "mpower", prefix);
end

function prefix = opClass(a, b)
    %OPCLASS Name the gridded operand class used in the error identifier.
    if isa(a, "pdbase")
        prefix = string(class(a));
    else
        prefix = string(class(b));
    end
end