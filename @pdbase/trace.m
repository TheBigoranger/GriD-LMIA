function out = trace(obj)
    %TRACE Sum the main diagonal of every stored square coefficient matrix.
    %
    %   Syntax:
    %     out = trace(obj)
    %
    %   Arguments:
    %     obj - Gridded object (pdmat or pdvar) whose coefficient matrices are
    %           square (a 1-by-1 payload is its own trace).
    %
    %   Output:
    %     out - Same dynamic class with scalar trace coefficients.
    %
    %   Errors:
    %     <class>:InvalidTrace - the payload is not square (rectangular
    %     matrices and vectors, as for MATLAB trace); raised before any
    %     coefficient is mapped, so the object is unchanged.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {eye(2), 2*eye(2)}, Degree=1);
    %     t = trace(A);

    % Reject before mapping: MATLAB trace is defined for square input only.
    if obj.MatrixSize(1) ~= obj.MatrixSize(2)
        error(string(class(obj)) + ":InvalidTrace", ...
            "trace requires square coefficient matrices.");
    end
    out = mapUnary(obj, @diagSum, [1 1]);
end

function val = diagSum(val)
    %DIAGSUM Sum the main diagonal of one square coefficient matrix.
    val = sum(diag(val));
end