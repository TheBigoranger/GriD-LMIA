function idx = end(obj, k, n)
    %END Last row or column index for derived matrix-payload indexing.
    %
    %   Syntax:
    %     B = A(1:end, end)
    %
    %   Arguments:
    %     obj - Gridded object (pdmat or pdvar) operated on.
    %     k - Position of the subscript that contains end.
    %     n - Total number of subscripts in the indexing expression.
    %
    %   Output:
    %     idx - Last valid matrix-payload subscript for the requested context.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {eye(2), 2 * eye(2)}, Degree=1);
    %     B = A(:, end);

    if n == 1
        idx = prod(obj.MatrixSize);
    elseif k <= 2
        idx = obj.MatrixSize(k);
    else
        idx = 1;
    end
end
