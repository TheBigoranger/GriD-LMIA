function disp(obj)
    %DISP Compact display for pdmat objects.
    %
    %   Syntax:
    %     disp(A)
    %
    %   Arguments:
    %     obj - Gridded object (pdmat or pdvar) operated on.
    %
    %   Output:
    %     This method prints to the command window and returns no value.
    %
    %   Example:
    %     A = pdmat({[0 1]}, {1, 2}, Degree=1);
    %     disp(A);

    fprintf("pdmat %s over %d-D grid, degree %s, source %s, rate rows %s\n", ...
        mat2str(obj.MatrixSize), obj.npar(), mat2str(obj.Degree), ...
        obj.SourceSummary, string(obj.NumRateRows ~= 0));
end
