function varargout = size(obj, varargin)
    %SIZE Matrix size of the coefficient payloads stored by a pdbase object.
    %
    %   Syntax:
    %     sz = size(obj)
    %     n = size(obj, dim)
    %     [m, n] = size(obj)
    %
    %   Arguments:
    %     obj - Gridded object (pdmat or pdvar) operated on.
    %     varargin - Optional dimension argument(s), as for MATLAB size.
    %
    %   Output:
    %     sz - 1-by-2 stored matrix payload size.
    %     n  - Size along one requested dimension; dimensions above two are 1.
    %     m  - Row count when size is called with multiple outputs.
    %
    %   Example:
    %     obj = pdbase({[0 1]}, [2 3], 0);
    %     sz = size(obj);

    sz = obj.MatrixSize;
    if ~isempty(varargin)
        % Match MATLAB matrix behavior: dimensions after row/column are
        % singleton; a vector (or several arguments) selects several sizes.
        if ~all(cellfun(@isnumeric, varargin))
            error("pdbase:InvalidDimension", ...
                "Dimension arguments must be positive integers.");
        end
        dim = horzcat(varargin{:});
        if isempty(dim) || ~isreal(dim) || any(~isfinite(dim)) || ...
                any(dim < 1) || any(dim ~= fix(dim))
            error("pdbase:InvalidDimension", ...
                "Dimension arguments must be positive integers.");
        end
        dimSize = ones(size(dim));
        inside = dim <= 2;
        dimSize(inside) = sz(dim(inside));
        if nargout <= 1
            varargout{1} = dimSize;
        else
            varargout = num2cell(dimSize);
        end
        return
    end

    if nargout <= 1
        % size(obj) returns the stored 1x2 payload shape as one output.
        varargout{1} = sz;
        return
    end

    % [m,n,...] = size(obj) splits the matrix shape across outputs, with
    % trailing dimensions reported as singleton.
    varargout = cell(1, nargout);
    for k = 1:nargout
        if k <= 2
            varargout{k} = sz(k);
        else
            varargout{k} = 1;
        end
    end
end
