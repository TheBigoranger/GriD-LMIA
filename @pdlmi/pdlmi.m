classdef (InferiorClasses = {?constraint, ?lmi}) pdlmi
    %PDLMI Cell-wise YALMIP constraints for PD-LMI expressions.
    %
    %   Syntax:
    %     C = pdlmi(expr, relation)
    %     C = pdlmi(expr, "==")
    %     C = pdlmi(expr, relation, "UsePolya")
    %     C = pdlmi(expr, relation, UsePolya=true, PolyaDegree=d)
    %     C = pdlmi(expr, relation, "UsePolya", "PolyaDegree", d)
    %     C = pdlmi(expr, relation, "UseFullBoxPreorder")
    %     C = pdlmi(expr, relation, FullBoxOrder=r)
    %     C = pdlmi(expr, relation, "UsePutinar")
    %     C = pdlmi(expr, relation, UsePutinar=true, PutinarOrder=r)
    %     C = pdlmi(expr, relation, PutinarOrder=r)
    %     C = pdlmi(expr, relation, "UseSparsePutinar")
    %     C = pdlmi(expr, relation, UseSparsePutinar=true, CliqueSize=b)
    %     C = pdlmi(expr, relation, CliqueSize=b)
    %     C = pdlmi(expr, relation, CliqueSize=b, SparsePutinarOrder=r)
    %     C = pdlmi(expr, relation, "UseSparseFullBoxPreorder")
    %     C = pdlmi(expr, relation, UseSparseFullBoxPreorder=true, BandWidth=b)
    %     C = pdlmi(expr, relation, BandWidth=b)
    %     C = pdlmi(expr, relation, BandWidth=b, SparseFullBoxOrder=r)
    %     F = [C1, C2, ...]
    %     F = [C1; C2; ...]
    %
    %   Arguments:
    %     expr     - pdvar residual, or pdmat residual for an inequality.
    %     relation - "<=", ">=", or "==" applied to assembled coefficients.
    %     options  - One optional inequality certificate selection. Sparse
    %                Putinar uses UseSparsePutinar, SparsePutinarOrder, and
    %                CliqueSize. Sparse full-box uses
    %                UseSparseFullBoxPreorder, SparseFullBoxOrder, and
    %                BandWidth.
    %
    %   Output:
    %     C - Constraint wrapper retaining the residual and assembly settings;
    %         C.toYalmip() returns the assembled YALMIP constraints.
    %     F - Terminal YALMIP constraint list formed after exporting each pdlmi
    %         operand. Apply certificate selections before concatenation.
    %
    %   Direct assembly is the default. Inequality classification scans every
    %   coefficient of the original residual across all physical cells and
    %   rate rows. A square residual is semidefinite only when every coefficient
    %   is Hermitian (numeric tolerance 1e-10); otherwise the entire inequality
    %   is entry-wise and issues pdlmi:ElementwiseInequality once per newly
    %   constructed wrapper. Equality is entry-wise and direct-only; supplying
    %   a certificate raises pdlmi:UnsupportedEqualityCertificate.
    %
    %   Pólya uses a nonnegative degree increment; Putinar, SparsePutinar,
    %   sparse full-box, and full-box use absolute Gram orders. Each accepts
    %   scalar uniform shorthand or an ell-element vector and stores a
    %   1-by-ell row. The five relaxations are mutually
    %   exclusive, operate independently per physical cell and rate row, and
    %   add no implicit positivity margin. Entry-wise Gram certificates are
    %   also independent for every MATLAB column-major matrix entry. Apply
    %   methods rebuild from Residual, so a new selection replaces the previous
    %   one.
    %
    %   For a known pdmat inequality, Direct and Pólya export one logical
    %   sufficient certificate using absolute tolerance 1e-10. A false export
    %   warns with pdlmi:InconclusiveCertificate because coefficient failure
    %   does not prove continuous-domain violation or indefiniteness. Gram
    %   certificates still export YALMIP constraints with auxiliary variables.
    %   Function-only pdmat residuals and pdmat equality are unsupported.
    %
    %   SparsePutinar defaults to CliqueSize=2 and the Putinar
    %   dimension-dependent order. CliqueSize=1 returns actual Direct state in
    %   one parameter, but remains SparsePutinar in multiple parameters, where
    %   it is not nested with Direct and can be infeasible although Direct is
    %   feasible (see useSpPut for a small example). Any
    %   larger size satisfying CliqueSize >= max(SparsePutinarOrder+1) returns
    %   actual dense Putinar state. Intermediate sizes use free PSD blocks on
    %   every sliding tensor window of Putinar's parity or empty/singleton
    %   Gram bases, with exact Bernstein coefficient matching. These windows
    %   group Bernstein basis labels rather than structurally sparse matrix
    %   entries.
    %
    %   CliqueSize or SparsePutinarOrder alone enables SparsePutinar. Explicit
    %   UseSparsePutinar=false conflicts with either parameter. Invalid sizes
    %   and orders raise pdlmi:InvalidCliqueSize and
    %   pdlmi:InvalidSparsePutinarOrder; an order below the
    %   dimension-dependent minimum raises pdlmi:SparsePutinarOrderTooLow.
    %
    %   Sparse full-box defaults to BandWidth=2. Its default order is
    %   floor(expr.Degree/2) for one parameter and ceil(expr.Degree/2)
    %   otherwise. Width one always returns actual Direct state. Above that
    %   endpoint, a width spanning every order axis returns actual FullBox
    %   state; equivalently BandWidth >= max(SparseFullBoxOrder+1).
    %   Intermediate widths use free PSD blocks on every axis-aligned
    %   tensor-basis window and exact Bernstein coefficient matching. In one
    %   parameter, widths two and three use windows of two or three consecutive
    %   Bernstein basis labels. Larger widths form a nested sufficient hierarchy,
    %   but strict improvement is not guaranteed.
    %
    %   BandWidth or SparseFullBoxOrder alone enables sparse full-box.
    %   Explicit UseSparseFullBoxPreorder=false conflicts with either parameter.
    %   Invalid widths and orders raise pdlmi:InvalidBandWidth and
    %   pdlmi:InvalidSparseFullBoxOrder; an order below the dimension-dependent
    %   minimum raises pdlmi:SparseFullBoxOrderTooLow.
    %
    %   Example:
    %     P = pdvar(2, {[0 1]}, "symmetric");
    %     direct = pdlmi(P, "<=");
    %     polya1 = pdlmi(P, "<=", "UsePolya");
    %     polya2 = direct.usePolya(2);
    %     directPos = P >= 0;
    %     putinar = directPos.usePutinar(1);
    %     sparsePutinar = directPos.useSpPut(2, 2);
    %     preorder = directPos.useFullBox();
    %     sparse = directPos.useSpBox(2);
    %     entrywise = pdvar(3, 2, {[0 1]}) >= 0;
    %     equality = P == eye(2);

    properties (SetAccess = private)
        Constraints
        Residual
        Relation
        UsePolya
        PolyaDegree
        UseFullBoxPreorder
        FullBoxOrder
        UsePutinar
        PutinarOrder
        UseSparsePutinar
        SparsePutinarOrder
        CliqueSize
        UseSparseFullBoxPreorder
        SparseFullBoxOrder
        BandWidth
    end

    methods
        function obj = pdlmi(expr, relation, varargin)
            if nargin < 2
                error("pdlmi:InvalidInput", ...
                    "pdlmi requires a residual expression and a relation.");
            end
            if ~(isa(expr, "pdvar") || isa(expr, "pdmat"))
                error("pdlmi:InvalidExpression", ...
                    "The pdlmi residual must be a pdvar or pdmat expression.");
            end
            if ~((ischar(relation) && isrow(relation) && ~isempty(relation)) || ...
                    (isstring(relation) && isscalar(relation) && ~ismissing(relation)))
                error("pdlmi:InvalidRelation", ...
                    "relation must be the scalar string '<=', '>=', or '=='.");
            end
            relation = string(relation);
            if ~isscalar(relation) || ~any(relation == ["<=", ">=", "=="])
                error("pdlmi:InvalidRelation", ...
                    "relation must be the scalar string '<=', '>=', or '=='.");
            end
            if isa(expr, "pdmat") && relation == "=="
                error("pdlmi:UnsupportedPdmatEquality", ...
                    "Coefficient equality remains supported only for pdvar residuals.");
            end
            if isa(expr, "pdmat") && expr.SourceSummary == "function"
                error("pdlmi:MissingCoefficientEvidence", ...
                    "Function-only pdmat residuals need Bernstein coefficient evidence.");
            end

            % Parse certificate selectors, then classify the comparison once from the original data.
            nPar = expr.npar();
            opts = parseOpts(relation == "==", nPar, varargin{:});
            comparisonMode = cmpMode(expr, relation);
            obj.Residual = expr;
            obj.Relation = relation;
            obj.UsePolya = opts.UsePolya;
            obj.PolyaDegree = opts.PolyaDegree;
            obj.UseFullBoxPreorder = opts.UseFullBoxPreorder;
            obj.FullBoxOrder = opts.FullBoxOrder;
            obj.UsePutinar = opts.UsePutinar;
            obj.PutinarOrder = opts.PutinarOrder;
            obj.UseSparsePutinar = false;
            obj.SparsePutinarOrder = zeros(1, nPar);
            obj.CliqueSize = 0;
            obj.UseSparseFullBoxPreorder = false;
            obj.SparseFullBoxOrder = zeros(1, nPar);
            obj.BandWidth = 0;
            % Full-box preorder: one Gram certificate per cell.
            if opts.UseFullBoxPreorder
                opts.FullBoxOrder = resolveOrder(expr, "box", ...
                    opts.FullBoxOrderSpecified, opts.FullBoxOrder);
                obj.FullBoxOrder = opts.FullBoxOrder;
                [targetDeg, specs] = boxSpec(expr, opts.FullBoxOrder);
                obj.Constraints = gramCons(expr, relation, targetDeg, ...
                    specs, comparisonMode, opts.ValidationMode);
            % Putinar: generator-weighted Gram certificate per cell.
            elseif opts.UsePutinar
                opts.PutinarOrder = resolveOrder(expr, "put", ...
                    opts.PutinarOrderSpecified, opts.PutinarOrder);
                obj.PutinarOrder = opts.PutinarOrder;
                [targetDeg, specs] = putSpec(expr, opts.PutinarOrder);
                obj.Constraints = gramCons(expr, relation, targetDeg, ...
                    specs, comparisonMode, opts.ValidationMode);
            % Sparse Putinar: Gram blocks restricted to clique windows.
            elseif opts.UseSparsePutinar
                order = resolveOrder(expr, "spPut", ...
                    opts.SparsePutinarOrderSpecified, opts.SparsePutinarOrder);
                cliqueSize = chkClique(opts.CliqueSize);

                % Size one has a family-specific lower endpoint; larger
                % saturated windows recover the authoritative dense Putinar.
                if cliqueSize == 1 && nPar == 1
                    obj.Constraints = coeffCons(expr, relation, ...
                        false, 0, comparisonMode, opts.ValidationMode);
                elseif cliqueSize > 1 && all(cliqueSize >= order + 1)
                    obj.UsePutinar = true;
                    obj.PutinarOrder = order;
                    [targetDeg, specs] = putSpec(expr, order);
                    obj.Constraints = gramCons(expr, relation, targetDeg, ...
                        specs, comparisonMode, opts.ValidationMode);
                else
                    % Genuinely sparse: keep the clique-window structure.
                    obj.UseSparsePutinar = true;
                    obj.SparsePutinarOrder = order;
                    obj.CliqueSize = cliqueSize;
                    [targetDeg, specs] = putSpec(expr, order);
                    obj.Constraints = gramCons(expr, relation, targetDeg, ...
                        specs, comparisonMode, opts.ValidationMode, cliqueSize);
                end
            % Sparse full box: banded Gram blocks of the full-box preorder.
            elseif opts.UseSparseFullBoxPreorder
                order = resolveOrder(expr, "spBox", ...
                    opts.SparseFullBoxOrderSpecified, opts.SparseFullBoxOrder);
                bandWidth = chkBand(opts.BandWidth);

                % Canonical endpoints preserve the established public states
                % and avoid auxiliary Gram variables when they add no freedom.
                if bandWidth == 1
                    obj.Constraints = coeffCons(expr, relation, ...
                        false, 0, comparisonMode, opts.ValidationMode);
                elseif all(bandWidth >= order + 1)
                    obj.UseFullBoxPreorder = true;
                    obj.FullBoxOrder = order;
                    [targetDeg, specs] = boxSpec(expr, order);
                    obj.Constraints = gramCons(expr, relation, targetDeg, ...
                        specs, comparisonMode, opts.ValidationMode);
                else
                    obj.UseSparseFullBoxPreorder = true;
                    obj.SparseFullBoxOrder = order;
                    obj.BandWidth = bandWidth;
                    [targetDeg, specs] = boxSpec(expr, order);
                    obj.Constraints = gramCons(expr, relation, targetDeg, ...
                        specs, comparisonMode, opts.ValidationMode, bandWidth);
                end
            else
                % Default: direct (or Pólya-elevated) coefficient constraints.
                obj.Constraints = coeffCons(expr, relation, ...
                    opts.UsePolya, opts.PolyaDegree, comparisonMode, ...
                    opts.ValidationMode);
            end
            if comparisonMode == "elementwise"
                warning("pdlmi:ElementwiseInequality", ...
                    "The residual is non-square or has a non-Hermitian coefficient; the inequality is assembled entry-wise.");
            end
        end

        out = useDirect(obj, varargin)
        out = usePolya(obj, varargin)
        out = useFullBox(obj, varargin)
        out = usePutinar(obj, varargin)
        out = useSpPut(obj, varargin)
        out = useSpBox(obj, varargin)
    end
end

function mode = cmpMode(expr, relation)
    %CMPMODE Select "equality", "semidefinite" or "elementwise" from the coefficients.
    %   Scan every cell, rate row, and coefficient; one fallback classifies the
    %   complete original residual as entry-wise.

    if relation == "=="
        mode = "equality";
        return
    end

    if expr.MatrixSize(1) ~= expr.MatrixSize(2)
        mode = "elementwise";
        return
    end

    mode = "semidefinite";
    cells = expr.cells();
    vals = expr.LocalValues;
    for c = 1:size(cells, 1)
        coeffs = helper.cellGet(vals, cells(c, :));
        for row = 1:size(coeffs, 1)
            for k = 1:size(coeffs, 2)
                mat = coeffs{row, k};
                if isa(mat, "sdpvar")
                    isHermitian = ishermitian(mat);
                else
                    % Relative to the data scale: large symmetric residuals
                    % carry round-off asymmetry above 1e-10.
                    isHermitian = norm(mat - mat', inf) <= ...
                        1e-10 * max(1, norm(mat, inf));
                end
                if ~isHermitian
                    mode = "elementwise";
                    return
                end
            end
        end
    end
end

function order = resolveOrder(expr, family, specified, order)
    %RESOLVEORDER Validate an explicit order, or pick the family default.
    if specified
        order = chkOrder(expr, family, order);
    else
        order = chkOrder(expr, family);
    end
end
