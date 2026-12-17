function verts = rateVerts(rb)
    %RATEVERTS Enumerate distinct vertices of a normalized rate box.
    %
    %   Syntax:
    %     verts = helper.rateVerts(rb)
    %
    %   Arguments:
    %     rb - ell-by-2 matrix of [lower upper] rate bounds, or [].
    %
    %   Output:
    %     verts - One row per distinct vertex of the rate box.
    %
    %   Example:
    %     helper.rateVerts([-1 1; 0 0])   % returns [-1 0; 1 0]
    %
    %   A direction with equal lower and upper bounds contributes one value.
    %   Other directions retain the lower-then-upper combRows order.

    if ~isempty(rb) && ~(isnumeric(rb) && isreal(rb) && ismatrix(rb) && ...
            size(rb, 2) == 2 && all(isfinite(rb), 'all') && all(rb(:, 1) <= rb(:, 2)))
        error("helper:InvalidRateBounds", ...
            "Rate bounds must be a finite ell-by-2 matrix with lower <= upper.");
    end
    if isempty(rb)
        verts = zeros(0, size(rb, 1));
        return
    end

    vals = num2cell(rb, 2).';
    for dim = find(rb(:, 1) == rb(:, 2)).'
        vals{dim} = rb(dim, 1);
    end
    verts = helper.combRows(vals);
end
