function init = mkCtorState(grid, sz, deg, vals, hasDec, rb, summary, ...
        continuity, validationMode, numRateRows)
    %MKCTORSTATE Package prepared coefficient data for the pdvar constructor.
    %
    %   Syntax:
    %     init = mkCtorState(grid, sz, deg, vals, hasDec, rb, ...
    %         summary, continuity, validationMode, numRateRows)
    %
    %   Arguments:
    %     grid, sz, deg, vals - Grid, matrix size, degree, and LocalValues.
    %     hasDec              - Decision-dependence flag.
    %     rb, summary         - RateBounds and source label.
    %     continuity          - Optional proven direction-wise lower bound.
    %     validationMode      - Optional "fast" or "strict" validation.
    %     numRateRows         - Zero or the number of explicit rate rows.
    %
    %   Output:
    %     init - Validated-state struct accepted only by pdvar internals.
    %
    %   Example (via public algebra):
    %     P = pdvar(1, {[0 1]});
    %     Q = -P;  % Unary algebra packages data through mkCtorState.


    if nargin < 10 || isempty(numRateRows)
        numRateRows = 0;
    end
    if nargin < 8
        continuity = [];
    end
    % One shared rule (kept identical for pdmat): infer when missing, recover C0.
    continuity = helper.resolveCont(vals, grid, deg, continuity);
    if nargin < 9
        validationMode = "fast";
    end

    % Assignment and slicing can remove the last decision column. Recompute
    % only potentially decision-backed outputs; known-only outputs stay cheap.
    if hasDec
        hasDec = hasDecision(vals);
    end

    init = struct( ...
        "PdvarInternal", true, ...
        "Grid", {grid}, ...
        "MatrixSize", sz, ...
        "Degree", deg, ...
        "LocalValues", {vals}, ...
        "Continuity", continuity, ...
        "ContainsDecision", hasDec, ...
        "NumRateRows", numRateRows, ...
        "RateBounds", rb, ...
        "SourceSummary", summary, ...
        "ValidationMode", validationMode);
end

function tf = hasDecision(vals)
    %HASDECISION Inspect actual affine bases, including later cells/rate rows.
    tf = false;
    for k = 1:numel(vals)
        value = vals{k};
        if iscell(value)
            tf = hasDecision(value);
        elseif isa(value, "sdpvar")
            base = getbase(value);
            tf = full(any(base(:, 2:end) ~= 0, "all"));
        end
        if tf
            return
        end
    end
end
