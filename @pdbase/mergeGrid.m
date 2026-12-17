function grid = mergeGrid(obj, errId, varargin)
    %MERGEGRID Build a same-bound common refinement grid for gridded operands.
    %
    %   Syntax:
    %     grid = obj.mergeGrid(errId, other1, other2, ...)
    %
    %   Arguments:
    %     errId  - Error identifier used for incompatible grids.
    %     others - Operands whose interior grid nodes are merged.
    %
    %   Output:
    %     grid - Same-bound common refinement containing all operand nodes.
    %
    %   Example (invoked through public pdmat algebra):
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     B = pdmat({[0 0.5 1]}, {10, 20, 30}, Degree=1);
    %     C = A + B;  % Uses the common refinement [0 0.5 1].
    %
    %   This protected helper preserves parameter bounds and inserts interior
    %   nodes from every pdbase operand. Different parameter dimensions or
    %   bounds raise ERRID; non-pdbase operands are ignored here and validated
    %   by the operation-specific conversion helper.

    grid = obj.GridInfo.Vectors;
    vals = [{obj}, varargin];
    for k = 1:numel(vals)
        val = vals{k};
        if ~isa(val, "pdbase")
            continue
        end
        if numel(grid) ~= val.npar()
            error(errId, "gridded operands must have the same parameter dimension.");
        end
        for p = 1:numel(grid)
            vec = val.GridInfo.Vectors{p};
            if grid{p}(1) ~= vec(1) || grid{p}(end) ~= vec(end)
                error(errId, "gridded operands must have matching grid bounds.");
            end
            if isequal(grid{p}, vec)
                continue
            end
            grid{p} = mergeNodes([grid{p}, vec]);
        end
    end
end

function nodes = mergeNodes(nodes)
    %MERGENODES Sort nodes and collapse rounding-noise duplicates.
    %
    %   Nodes closer than 8*eps*scale are one physical knot, so 0.3 and
    %   0.1+0.2 no longer create a sliver cell. The first and last nodes are
    %   the parameter bounds and are always kept.
    nodes = unique(nodes, "sorted");
    tol = 8 * eps * max(abs(nodes([1 end])));
    keep = true(size(nodes));
    last = nodes(1);
    for k = 2:numel(nodes) - 1
        if nodes(k) - last <= tol || nodes(end) - nodes(k) <= tol
            keep(k) = false;     % noise duplicate of a kept neighbor or bound
        else
            last = nodes(k);
        end
    end
    nodes = nodes(keep);
end
