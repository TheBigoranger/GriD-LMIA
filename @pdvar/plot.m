function plot(obj, varargin)
    %PLOT Reject plotting of a decision-variable object.
    %
    %   Syntax:
    %     plot(P)
    %
    %   Arguments:
    %     obj - pdvar object (unused; plotting is not defined).
    %
    %   Output:
    %     This call always raises pdvar:UnsupportedPlot.
    %
    %   Example:
    %     P = pdvar(2, {[0 1]}, "symmetric");
    %     try, plot(P); catch err, disp(err.identifier), end
    %
    %   Plot a known value instead: assign decisions, then plot(value(P)).

    error("pdvar:UnsupportedPlot", ...
        "A pdvar holds decision variables and cannot be plotted; plot value(P) instead.");
end