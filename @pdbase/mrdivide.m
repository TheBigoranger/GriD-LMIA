function out = mrdivide(a, b)
    %MRDIVIDE Divide a gridded object by a nonzero real scalar.
    %
    %   Syntax:
    %     out = a / b
    %
    %   Arguments:
    %     a, b - One gridded pdmat or pdvar object and one finite, nonzero,
    %            real numeric scalar (scalar divisor on the right).
    %
    %   Output:
    %     out - The object scaled by the reciprocal scalar, as in A*(1/s).
    %
    %   Example:
    %     A = pdmat({[0 1]}, {2, 4}, Degree=1);
    %     B = A / 2;   % coefficients {1, 2}
    %
    %   Division by another object, a matrix or a scalar object is not
    %   supported; a zero or nonfinite scalar raises InvalidDivisor.

    obj = a;
    s = b;
    if ~isa(obj, "pdbase") || ~(isnumeric(s) && isscalar(s))
        error(opClass(a, b) + ":UnsupportedOperator", ...
            "%s requires a gridded object and a numeric scalar divisor.", "mrdivide");
    end
    if ~(isreal(s) && isfinite(s) && s ~= 0)
        error(opClass(a, b) + ":InvalidDivisor", ...
            "The scalar divisor must be finite, real and nonzero.");
    end
    out = obj * (1 / double(s));
end

function prefix = opClass(a, b)
    %OPCLASS Name the gridded operand class used in error identifiers.
    if isa(a, "pdbase")
        prefix = string(class(a));
    else
        prefix = string(class(b));
    end
end