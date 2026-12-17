function out = horzcat(varargin)
    %HORZCAT Horizontally concatenate compatible derived payload objects.
    %
    %   Syntax:
    %     C = [A, B]
    %
    %   Arguments:
    %     varargin - Gridded objects and compatible numeric blocks, combined in the given order.
    %
    %   Output:
    %     C - Concatenated derived object returned by the class-owned cat.
    %
    %   Direct pdbase operands are rejected because pdbase represents one
    %   scalar payload container rather than a MATLAB object array.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     C = [A, A];

    if any(cellfun(@(arg) strcmp(class(arg), "pdbase"), varargin))
        error("pdbase:UnsupportedConcatenation", ...
            "Direct pdbase operands cannot be concatenated.");
    end
    out = cat(2, varargin{:});
end
