function out = times(a, b)
    %TIMES Element-wise product of a gridded object with a real scalar.
    %
    %   Syntax:
    %     out = a .* b
    %     out = times(a, b)
    %
    %   Arguments:
    %     a, b - One gridded pdmat or pdvar object and one finite real
    %            numeric scalar, in either order.
    %
    %   Output:
    %     out - Same as the matrix product A*s.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     B = A .* 3;   % coefficients {3, 6}
    %
    %   Element-wise products of two objects or with a matrix are not
    %   supported and raise UnsupportedOperator.

    if isa(a, "pdbase") && isnumeric(b) && isscalar(b)
        out = a * b;
    elseif isa(b, "pdbase") && isnumeric(a) && isscalar(a)
        out = a * b;
    else
        if isa(a, "pdbase")
            prefix = string(class(a));
        else
            prefix = string(class(b));
        end
        error(prefix + ":UnsupportedOperator", ...
            "times requires a gridded object and a numeric scalar.");
    end
end