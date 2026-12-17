function n = npar(obj)
    %NPAR Number of parameter dimensions in the tensor grid.
    %
    %   Syntax:
    %     n = npar(obj)
    %     n = obj.npar()
    %
    %   Arguments:
    %     obj - Gridded object (pdmat or pdvar) operated on.
    %
    %   Output:
    %     n - Number of parameter directions in the stored grid.
    %
    %   Example:
    %     obj = pdbase({[0 1], [10 20]}, [1 1], 0);
    %     n = obj.npar();

    n = numel(obj.GridInfo.Vectors);
end
