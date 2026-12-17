function out = circshift(obj, varargin)
    %CIRCSHIFT Reject unsupported matrix operation with a clear error.
    %
    %   Syntax:
    %     circshift(A, shift)
    %
    %   Arguments:
    %     obj - Gridded pdmat or pdvar object.
    %
    %   Output:
    %     This operation is not supported; it always raises an error.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {ones(2,3), ones(2,3)}, Degree=1);
    %     try, circshift(A, 1); catch err, disp(err.identifier), end   % :UnsupportedOperation
    %
    %   Cell-wise Bernstein storage has no defined meaning for circularly shifting matrix entries, so
    %   the call fails explicitly instead of returning the object unchanged.

    prefix = string(class(obj));
    if ~isa(obj, "pdbase")
        prefix = string(class(b));
    end
    error(prefix + ":UnsupportedOperation", ...
        "%s is not supported for gridded %s objects.", "circshift", prefix);
end