function out = kron(a, b)
    %KRON Reject unsupported matrix operation with a clear error.
    %
    %   Syntax:
    %     kron(A, B)
    %
    %   Arguments:
    %     a, b - Operands, at least one a gridded pdmat or pdvar object.
    %
    %   Output:
    %     This operation is not supported; it always raises an error.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {eye(2), eye(2)}, Degree=1);
    %     try, kron(A, A); catch err, disp(err.identifier), end   % :UnsupportedOperation
    %
    %   Cell-wise Bernstein storage has no defined meaning for Kronecker products, so
    %   the call fails explicitly instead of returning the object unchanged.

    prefix = string(class(a));
    if ~isa(a, "pdbase")
        prefix = string(class(b));
    end
    error(prefix + ":UnsupportedOperation", ...
        "%s is not supported for gridded %s objects.", "kron", prefix);
end