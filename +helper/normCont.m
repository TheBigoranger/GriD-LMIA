function continuity = normCont(value, nPar, nCell, degree, owner)
    %NORMCONT Validate and normalize a public continuity request.
    %
    %   Syntax:
    %     continuity = helper.normCont(value, nPar, nCell, degree, owner)
    %     continuity = helper.normCont(value, nPar, [], [], owner)
    %
    %   Arguments:
    %     value  - Scalar or 1-by-nPar request of nonnegative integers or Inf.
    %     nPar   - Number of parameters.
    %     nCell  - Physical-cell count per axis, or [] to validate only.
    %     degree - Bernstein degree per axis, or [] to validate only.
    %     owner  - Class name; errors use the identifier owner:InvalidContinuity.
    %
    %   Output:
    %     continuity - 1-by-nPar orders; an order at or above the degree, or on
    %                  a single-cell axis, is stored as Inf.
    %
    %   Example:
    %     c = helper.normCont(1, 2, [3 1], [3 2], "pdmat");   % returns [1 Inf]

    errId = owner + ":InvalidContinuity";
    if ~(isnumeric(value) && isreal(value) && isvector(value) && ...
            ~isempty(value) && all(~isnan(value), "all") && ...
            all(value == inf | ...
            (isfinite(value) & value >= 0 & value == fix(value)), "all"))
        error(errId, "Continuity must contain nonnegative integers or Inf.");
    end
    if isscalar(value)
        continuity = repmat(double(value), 1, nPar);
    elseif numel(value) == nPar
        continuity = reshape(double(value), 1, []);
    else
        error(errId, "Continuity must be scalar or have one entry per parameter.");
    end
    if ~isempty(nCell)
        % A fully matched or single-cell axis carries no seam to constrain.
        continuity(nCell == 1 | continuity >= degree) = inf;
    end
end