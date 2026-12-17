function continuity = resolveCont(vals, grid, degree, continuity)
    %RESOLVECONT Infer or recover proven continuity for rebuilt coefficient data.
    %
    %   Syntax:
    %     continuity = helper.resolveCont(vals, grid, degree, [])
    %     continuity = helper.resolveCont(vals, grid, degree, propagated)
    %
    %   Arguments:
    %     vals       - Nested cell-wise coefficient tree.
    %     grid       - Physical grid vectors, one vector per parameter.
    %     degree     - 1-by-ell Bernstein degree.
    %     propagated - [] for full inference, or a propagated lower bound.
    %
    %   Output:
    %     continuity - Proven direction-wise continuity. An empty request is
    %                  fully inferred; a propagated -1 is raised only to C0
    %                  (cancellation can restore it without over-claiming C1+);
    %                  other entries are returned unchanged.
    %
    %   Example:
    %     c = helper.resolveCont({{0, 1}, {1, 3}}, {[0 1 2]}, 1, -1);   % C0 -> 0

    nCell = cellfun(@numel, grid) - 1;
    if isempty(continuity)
        [~, continuity] = helper.chkCont(vals, nCell, degree, grid);
    elseif any(continuity < 0)
        % Scan C0 only: higher orders are not proven by a propagated bound.
        [~, recovered] = helper.chkCont(vals, nCell, degree, grid, ...
            zeros(1, numel(grid)));
        lost = continuity < 0;
        continuity(lost) = recovered(lost);
    end
end