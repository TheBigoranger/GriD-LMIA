function [vals, labels] = fitVals(info, deg, sz, evalFcn, owner)
    %FITVALS Fit cell-wise Bernstein coefficients from point samples.
    %
    %   Syntax:
    %     vals = helper.fitVals(info, deg, sz, evalFcn, owner)
    %     [vals, labels] = helper.fitVals(info, deg, sz, evalFcn, owner)
    %
    %   Arguments:
    %     info    - Normalized grid metadata with Vectors and NumNodes fields.
    %     deg     - Scalar or 1-by-ell Bernstein degree.
    %     sz      - Matrix payload size for every sampled value.
    %     evalFcn - Function handle accepting one row parameter point.
    %     owner   - Error identifier stem for degree validation.
    %
    %   Output:
    %     vals   - Nested cell-wise coefficient tree in combRows label order.
    %     labels - Local Bernstein labels used for every physical cell.
    %
    %   Example:
    %     grid = helper.mkGrid({[0 1]});
    %     vals = helper.fitVals(grid, 1, [1 1], @(rho) rho(1), "pdmat");
    %
    %   The fitting points are the local tensor Bernstein nodes. The same
    %   inverse basis matrix is reused for every physical cell, while evalFcn
    %   sees points mapped to that cell's physical parameter bounds.
    vecs = info.Vectors;
    nPar = numel(vecs);
    deg = helper.normDeg(deg, nPar, owner + ":InvalidDegree", "Degree");
    % ponytail: equispaced fitting is unstable at high degree; reject it until
    % a stable fitting algorithm replaces this collocation solve.
    if any(deg > 64)
        error(owner + ":UnstableBernsteinFit", ...
            "Explicit Degree is too high for stable Bernstein fitting.");
    end
    labels = helper.combRows(arrayfun(@(d) 0:d, deg, ...
        "UniformOutput", false));
    nCoeff = size(labels, 1);
    alphas = zeros(nCoeff, nPar);
    active = deg > 0;
    alphas(:, active) = labels(:, active) ./ deg(active);
    basis = zeros(nCoeff, nCoeff);
    for s = 1:nCoeff
        for k = 1:nCoeff
            term = 1;
            for p = 1:nPar
                q = labels(k, p);
                term = term * nchoosek(deg(p), q) * ...
                    alphas(s, p) ^ q * ...
                    (1 - alphas(s, p)) ^ (deg(p) - q);
            end
            basis(s, k) = term;
        end
    end
    % Reject fits that could corrupt coefficients before polynomial checks.
    if rcond(basis) < 1e-6
        error(owner + ":UnstableBernsteinFit", ...
            "Bernstein fitting is ill-conditioned for this Degree.");
    end
    weights = basis \ eye(nCoeff);
    nCell = info.NumNodes - 1;
    vals = helper.mkNest(nCell, @fitCell);

    function coeffs = fitCell(subs)
        %FITCELL Fit one cell: sample at Bernstein nodes and solve for its controls.
        bounds = zeros(nPar, 2);
        for p = 1:nPar
            bounds(p, :) = vecs{p}(subs(p):(subs(p) + 1));
        end
        lower = bounds(:, 1).';
        upper = bounds(:, 2).';
        width = upper - lower;
        samples = cell(1, nCoeff);
        for s = 1:nCoeff
            % Anchor each coordinate at its nearer knot to preserve endpoints exactly.
            alpha = alphas(s, :);
            nearUpper = alpha > 0.5;
            pt = lower + alpha .* width;
            pt(nearUpper) = upper(nearUpper) - (1 - alpha(nearUpper)) .* width(nearUpper);
            samples{s} = evalFcn(pt);
            if isa(samples{s}, "single")
                samples{s} = double(samples{s});   % never downcast the fit
            end
            % A malformed sample would silently corrupt every coefficient.
            if ~(isnumeric(samples{s}) && isreal(samples{s}) && ...
                    isequal(size(samples{s}), sz) && ...
                    all(isfinite(samples{s}), 'all'))
                error(owner + ":InvalidFunctionOutput", ...
                    "The function must return a finite real numeric %dx%d matrix.", sz(1), sz(2));
            end
        end
        coeffs = cell(1, nCoeff);
        for c = 1:nCoeff
            acc = zeros(sz);
            for s = 1:nCoeff
                acc = acc + samples{s} .* weights(c, s);
            end
            coeffs{c} = acc;
        end
    end
end
