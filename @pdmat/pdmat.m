classdef (InferiorClasses = {?sdpvar}) pdmat < pdbase
    %PDMAT Known matrix data on a parameter grid.
    %
    %   Syntax:
    %     A = pdmat(gridVectors, source)
    %     A = pdmat(gridVectors, source, Degree=m, Continuity=c, RateBounds=rb)
    %
    %   Arguments:
    %     gridVectors - Parameter grid cell array or one-vector shorthand.
    %     source      - Function handle, global coefficient grid, or LocalValues.
    %                   An explicitly empty source ({} or []) is rejected
    %                   (pdmat:InvalidLocalValues / pdmat:InvalidSource);
    %                   use zeros for a zero object. Single precision
    %                   grids, coefficients and function outputs enter as double.
    %     Degree      - Optional scalar shorthand or ell-element Bernstein degree.
    %     Continuity  - Optional nonnegative integer or Inf lower bound per
    %                   direction, verified against coefficient evidence.
    %     RateBounds  - Optional ell-by-2 parameter-rate box.
    %
    %   Output:
    %     A - Known parameter-dependent matrix data.
    %
    %   source may be a function handle, a global cell grid of numeric
    %   Bernstein coefficients, or nested LocalValues in the pdbase contract.
    %   Numeric coefficients and algebra constants must be double or single;
    %   integer classes are rejected to prevent saturating/rounded arithmetic.
    %   Integer grid vectors are converted to double before cell arithmetic.
    %   Nested LocalValues with a C0 mismatch produce a
    %   pdmat:DiscontinuousLocalValues warning and IsContinuous=false;
    %   their cell-wise coefficient data is left unchanged.
    %   Function-backed objects without Degree only probe the lower grid
    %   point for size; inherited LocalValues are placeholder zeros, not
    %   coefficient evidence and Continuity is -1 in every direction; an
    %   explicit request fails with pdmat:FunctionOnlyContinuity.
    %   Function handles with explicit Degree are
    %   validated as local Bernstein data while retaining FunctionHandle.
    %   Ill-conditioned explicit-degree fits fail with
    %   pdmat:UnstableBernsteinFit instead of storing unreliable controls.
    %   Public Degree is a 1-by-ell row vector. Explicit multidimensional
    %   scalar Degree expands uniformly and warns once; omitted inference and
    %   one-dimensional construction remain warning-free.
    %   When Continuity is omitted for coefficient-backed data, the highest
    %   provable direction-wise order is inferred. Explicit requests store
    %   the normalized requested lower bound after verification and fail with
    %   pdmat:ContinuityMismatch when the coefficients do not support it.
    %   A multidimensional scalar request expands uniformly and warns once;
    %   single-cell axes and requests at least Degree normalize to Inf.
    %   RateBounds alone is metadata. Explicit nested leaves may instead use
    %   one row per distinct vertex, ordered by combRows(RateBounds); fixed
    %   directions contribute one value instead of duplicate endpoints.
    %
    %   Example:
    %     data = {1, 2, 3};
    %     A = pdmat([0 1 2], data, Degree=1, Continuity=0);
    %     c = A.coeffs(2);

    properties (SetAccess = immutable)
        % Private access would let the builtin call in subsasgn overwrite it.
        FunctionHandle
    end

    methods
        function obj = pdmat(gridVectors, source, varargin)
            if nargin < 1 || (nargin < 2 && ~isstruct(gridVectors))
                error("pdmat:InvalidInput", ...
                    "pdmat requires grid vectors and a coefficient or function source.");
            end
            if nargin == 1 && isstruct(gridVectors) && isfield(gridVectors, "PdmatInternal")
                % Private algebra helpers supply validated metadata so an
                % internal rewrap never repeats a user-facing warning.
                init = gridVectors;
                grid = init.Grid;
                sz = init.MatrixSize;
                deg = init.Degree;
                vals = init.LocalValues;
                if isfield(init, "Continuity")
                    continuity = init.Continuity;
                else
                    continuity = double(init.IsContinuous) - 1;
                end
                summary = init.SourceSummary;
                fh = init.FunctionHandle;
                if isfield(init, "NumRateRows")
                    numRateRows = init.NumRateRows;
                else
                    numRateRows = 0;
                end
                if isfield(init, "RateBounds")
                    rb = init.RateBounds;
                else
                    rb = [];
                end
                if isfield(init, "ValidationMode")
                    validationMode = helper.normMode( ...
                        init.ValidationMode, "pdmat");
                else
                    validationMode = "fast";
                end
                warnCont = false;
            else
                [degOpt, degreeSpecified, contOpt, contSpecified, ...
                    rbOpt, validationMode] = ...
                    parseOpts(varargin{:});
                if isnumeric(gridVectors) && isvector(gridVectors) && numel(gridVectors) >= 2
                    % Accept scalar-parameter shorthand at the public entry;
                    % pdbase still receives its strict cell-vector grid contract.
                    gridVectors = {gridVectors};
                end

                grid = gridVectors;
                % Single-precision data enters as double so mixed classes
                % never downcast later coefficient arithmetic.
                source = toDouble(source);
                [sz, deg, vals, continuity, summary, fh, rb] = ...
                    normSource(grid, source, degOpt, degreeSpecified, ...
                    rbOpt, contOpt, contSpecified);
                numRateRows = 0;
                warnCont = summary == "coefficient-backed" && ...
                    any(continuity < 0);
            end

            % pdmat remains known numeric data; RateBounds is independent
            % metadata unless explicit LocalValues contain rate-vertex rows.
            obj@pdbase(grid, sz, deg, vals, ...
                Continuity=continuity, ...
                ContainsDecision= false, ...
                NumRateRows=numRateRows, ...
                RateBounds=rb, ...
                SourceSummary=summary, ...
                ValidationMode=validationMode);

            obj.FunctionHandle = fh;
            if warnCont
                warning("pdmat:DiscontinuousLocalValues", ...
                    "Nested LocalValues have no C0 guarantee in every direction; IsContinuous is false.");
            end
        end
    end

    methods (Access = protected)
        out = mkUnOp(obj, vals, sz)
        out = mkRhodiff(obj, deg, vals, rb, hasDec, numRateRows, continuity)
    end

end

function [degOpt, degreeSpecified, contOpt, contSpecified, ...
        rbOpt, validationMode] = parseOpts(varargin)
    %PARSEOPTS Parse optional Bernstein degree and rate metadata.
    degOpt = [];
    degreeSpecified = false;
    contOpt = [];
    contSpecified = false;
    rbOpt = [];
    validationMode = "fast";
    seenDegree = false;
    seenRate = false;
    seenContinuity = false;
    seenValidation = false;
    if mod(numel(varargin), 2) ~= 0
        if ~isempty(varargin) && ...
                ((ischar(varargin{end}) && strcmp(varargin{end}, "ValidationMode")) || ...
                (isstring(varargin{end}) && isscalar(varargin{end}) && ...
                ~ismissing(varargin{end}) && varargin{end} == "ValidationMode"))
            error("pdmat:InvalidValidationMode", ...
                "ValidationMode requires the scalar text 'fast' or 'strict'.");
        end
        error("pdmat:InvalidOptions", "pdmat options must be Name=Value pairs.");
    end

    for k = 1:2:numel(varargin)
        name = varargin{k};
        if ~(ischar(name) || (isstring(name) && isscalar(name)))
            error("pdmat:InvalidOptions", "pdmat option names must be strings or character vectors.");
        end
        name = string(name);
        switch name
            case "Degree"
                if seenDegree
                    error("pdmat:DuplicateOption", ...
                        "Degree may be supplied only once.");
                end
                degOpt = varargin{k + 1};
                seenDegree = true;
                degreeSpecified = true;
            case "RateBounds"
                if seenRate
                    error("pdmat:DuplicateOption", ...
                        "RateBounds may be supplied only once.");
                end
                rbOpt = varargin{k + 1};
                seenRate = true;
            case "Continuity"
                if seenContinuity
                    error("pdmat:DuplicateOption", ...
                        "Continuity may be supplied only once.");
                end
                contOpt = varargin{k + 1};
                contSpecified = true;
                seenContinuity = true;
            case "ValidationMode"
                if seenValidation
                    error("pdmat:InvalidValidationMode", ...
                        "ValidationMode may be supplied only once.");
                end
                validationMode = helper.normMode(varargin{k + 1}, "pdmat");
                seenValidation = true;
            case {"IsContinuous", "ContainsDecision"}
                error("pdmat:UnsupportedOption", ...
                    "%s is fixed internally for pdmat and is not a constructor option.", name);
            otherwise
                error("pdmat:UnknownOption", "Unsupported pdmat option: %s.", name);
        end
    end
end

function val = toDouble(val)
    %TODOUBLE Convert single-precision leaves of a numeric or cell source to double.
    if iscell(val)
        val = cellfun(@toDouble, val, UniformOutput=false);
    elseif isa(val, "single")
        val = double(val);
    end
end
