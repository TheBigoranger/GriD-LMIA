function [tf, continuity] = chkCont(vals, nCell, degree, grids, maxOrders)
    %CHKCONT Verify and classify direction-wise continuity across cell faces.
    %
    %   Syntax:
    %     tf = helper.chkCont(vals, nCell, degree)
    %     [tf, continuity] = helper.chkCont(vals, nCell, degree, grids)
    %     [tf, continuity] = helper.chkCont(..., grids, maxOrders)
    %
    %   Arguments:
    %     vals      - Nested coefficient tree, including every active row.
    %     nCell     - 1-by-ell physical-cell count.
    %     degree    - 1-by-ell local Bernstein degree.
    %     grids     - Optional physical grid vectors used to scale derivatives.
    %     maxOrders - Optional scalar or ell-vector verification caps.
    %
    %   Outputs:
    %     tf         - True when every requested seam order matches.
    %     continuity - Highest proved order per direction, with -1 for a C0
    %                  failure and Inf after all orders through Degree pass.
    %
    %   Example:
    %     [tf, c] = helper.chkCont(vals, [2 1], [2 1], ...
    %         {[0 1 3], [0 2]}, [1 0]);
    %
    %   Without maxOrders every order through the axis degree is verified;
    %   pass maxOrders=0 for a C0-only check. Classification compares physical derivatives through the
    %   requested order on complete tensor faces, matrix entries, and rows.
    %   Forward differences are divided by the physical cell width to the
    %   requested power; the common Bernstein derivative factor cancels
    %   across each same-degree interface. Inf is returned only after every
    %   condition through the axis degree has passed.

    nPar = numel(nCell);
    nCell = reshape(nCell, 1, []);
    degree = reshape(degree, 1, []);
    if nargin < 4 || isempty(grids)
        grids = arrayfun(@(n) 0:n, nCell, "UniformOutput", false);
    end
    if nargin < 5 || isempty(maxOrders)
        maxOrders = degree;
    elseif isscalar(maxOrders)
        maxOrders = repmat(maxOrders, 1, nPar);
    else
        maxOrders = reshape(maxOrders, 1, []);
    end

    if numel(degree) ~= nPar || numel(grids) ~= nPar || ...
            numel(maxOrders) ~= nPar
        error("helper:InvalidContinuityInput", ...
            "Cell counts, degrees, grids, and maximum orders must have one entry per parameter.");
    end

    cells = helper.combRows(arrayfun(@(n) 1:n, nCell, ...
        "UniformOutput", false));
    labels = helper.combRows(arrayfun(@(d) 0:d, degree, ...
        "UniformOutput", false));
    strides = fliplr(cumprod([1, fliplr(degree(2:end) + 1)]));
    continuity = inf(1, nPar);
    tf = true;
    for dim = 1:nPar
        if nCell(dim) == 1
            continue
        end
        limit = min(degree(dim), maxOrders(dim));
        continuity(dim) = -1;
        % A face's tangential labels and axis stride do not depend on its
        % physical cell, rate row, or matrix payload. Prepare them once.
        tangential = labels(labels(:, dim) == 0, :);
        faceStarts = 1 + tangential * strides';
        widths = diff(grids{dim});
        for order = 0:limit
            offsets = 0:order;
            weights = (-1).^(order - offsets) .* ...
                arrayfun(@(k) nchoosek(order, k), offsets);
            leftIndices = faceStarts + (degree(dim) - order + offsets) * strides(dim);
            rightIndices = faceStarts + offsets * strides(dim);
            % Physical derivative scaling is separate from the shared
            % finite-difference stencil, and must survive nonuniform grids.
            if ~orderMatches(dim, leftIndices, rightIndices, weights, widths.^order)
                tf = false;
                break
            end
            continuity(dim) = order;
        end
        if continuity(dim) == degree(dim)
            continuity(dim) = inf;
        elseif continuity(dim) < limit
            tf = false;
        end
    end

    function matches = orderMatches(dim, leftIndices, rightIndices, weights, widthPowers)
        %ORDERMATCHES True when every face and rate row of one axis agrees at the given derivative order.
        matches = true;
        step = zeros(1, nPar);
        step(dim) = 1;
        for cellIdx = 1:size(cells, 1)
            subs = cells(cellIdx, :);
            if subs(dim) == nCell(dim)
                continue
            end
            lhs = helper.cellGet(vals, subs);
            rhs = helper.cellGet(vals, subs + step);
            for row = 1:size(lhs, 1)
                for faceIdx = 1:size(leftIndices, 1)
                    [leftDiff, leftMag] = faceDiff(lhs, leftIndices(faceIdx, :), ...
                        weights, widthPowers(subs(dim)), row);
                    [rightDiff, rightMag] = faceDiff(rhs, rightIndices(faceIdx, :), ...
                        weights, widthPowers(subs(dim) + 1), row);
                    if ~sameMat(leftDiff, rightDiff, max(leftMag, rightMag))
                        matches = false;
                        return
                    end
                end
            end
        end
    end

    function [out, mag] = faceDiff(leaf, indices, weights, widthPower, row)
        %FACEDIFF Weighted finite difference of one face (and its stencil magnitude) scaled by the physical width.
        out = 0;
        mag = 0;
        % Retain accumulation order and exact symbolic comparison semantics.
        for k = 1:numel(weights)
            out = out + weights(k) * leaf{row, indices(k)};
            if isnumeric(leaf{row, indices(k)})
                % Stencil input size: the rounding noise of the difference
                % scales with it, not with the (possibly cancelled) result.
                mag = mag + abs(weights(k)) * norm(leaf{row, indices(k)}, 'fro');
            end
        end
        % Exact zero derivatives stay zero when a tiny width power underflows.
        if isnumeric(out) && all(out == 0, "all")
            mag = 0;
            return
        end
        out = out ./ widthPower;
        mag = mag / widthPower;
    end
end

function tf = sameMat(lhs, rhs, mag)
    %SAMEMAT Compare numeric faces tolerantly and affine faces exactly.
    if isa(lhs, "sdpvar") || isa(rhs, "sdpvar")
        difference = lhs - rhs;
        if isa(difference, "sdpvar")
            % Comparing affine bases proves identity without assigning or
            % numerically sampling the underlying YALMIP decisions.
            tf = all(full(getbase(difference)) == 0, "all");
        else
            tf = isnumeric(difference) && all(difference == 0, "all");
        end
        return
    end
    % Nonfinite scaled faces cannot establish a numerical continuity bound.
    if any(~isfinite(lhs), "all") || any(~isfinite(rhs), "all")
        tf = false;
        return
    end
    difference = lhs - rhs;
    % Purely relative tolerance (no absolute floor): the jump is judged against
    % the derivative size, plus a rounding allowance proportional to the
    % stencil inputs, so tiny-scale data and wide cells cannot hide a real
    % discontinuity while a large common offset does not create a false one.
    tol = max(1e-9 * max(norm(lhs, 'fro'), norm(rhs, 'fro')), 64 * eps * mag);
    if ~isfinite(tol)
        % Compare in one common scale if finite entries overflow their norms.
        scale = max([abs(lhs(:)); abs(rhs(:))]);
        lhs = lhs / scale;
        rhs = rhs / scale;
        difference = lhs - rhs;
        tol = 1e-9 * max([norm(lhs, 'fro'), norm(rhs, 'fro')]);
    end
    tf = norm(difference, 'fro') <= tol;
end
