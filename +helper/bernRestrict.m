function map = bernRestrict(degree, lo, hi)
    %BERNRESTRICT Restrict Bernstein controls to a normalized subinterval.
    %
    %   Syntax:
    %     map = helper.bernRestrict(degree, lo, hi)
    %
    %   Arguments:
    %     degree - Nonnegative integer Bernstein degree.
    %     lo, hi - Normalized endpoints with 0 <= lo < hi <= 1.
    %
    %   Output:
    %     map - (degree+1)-square matrix; new controls = map * old controls.
    %
    %   Example:
    %     helper.bernRestrict(2, 0, 0.5)   % returns [1 0 0; .5 .5 0; .25 .5 .25]
    %
    %   Each row maps the original controls to one control on [lo,hi],
    %   preserving both endpoints (de Casteljau subdivision).
    if ~(isnumeric(degree) && isscalar(degree) && degree >= 0 && ...
            degree == fix(degree) && isnumeric(lo) && isscalar(lo) && ...
            isnumeric(hi) && isscalar(hi) && 0 <= lo && lo < hi && hi <= 1)
        error("helper:InvalidRestriction", ...
            "bernRestrict needs a nonnegative integer degree and 0 <= lo < hi <= 1.");
    end
    map = eye(degree + 1);
    if hi < 1
        [map, ~] = splitMap(map, hi);
    end
    if lo > 0
        [~, map] = splitMap(map, lo / hi);
    end
end

function [left, right] = splitMap(map, t)
    %SPLITMAP De Casteljau subdivision applied to numeric control weights.
    degree = size(map, 1) - 1;
    left = zeros(size(map));
    right = zeros(size(map));
    left(1, :) = map(1, :);
    right(end, :) = map(end, :);
    for level = 1:degree
        map = (1 - t) * map(1:end-1, :) + t * map(2:end, :);
        left(level + 1, :) = map(1, :);
        right(end - level, :) = map(end, :);
    end
end
