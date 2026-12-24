function out = useDirect(obj, varargin)
    %USEDIRECT Rebuild the residual with default Direct coefficient assembly.
    %
    %   Syntax:
    %     out = obj.useDirect()
    %     out = obj.useDirect("ValidationMode", mode)
    %
    %   Arguments:
    %     obj  - pdlmi wrapper, with or without a relaxation selected.
    %     mode - Optional "fast" (default) or "strict" assembly validation.
    %
    %   Output:
    %     out - New pdlmi wrapper equal to pdlmi(obj.Residual, obj.Relation):
    %           every relaxation flag and order is back at its default.
    %           obj itself is unchanged.
    %
    %   Example:
    %     P = pdvar(2, [0 1], "symmetric", Degree=2);
    %     C = P >= 0;
    %     relaxed = C.usePutinar();
    %     direct = relaxed.useDirect();   % undo the relaxation
    %
    %   Positional arguments are rejected with pdlmi:InvalidApplyOptions.

    [args, mode] = applyArgs(varargin);
    if ~isempty(args)
        error("pdlmi:InvalidApplyOptions", ...
            "useDirect accepts only the trailing ValidationMode option.");
    end
    out = pdlmi(obj.Residual, obj.Relation, ValidationMode=mode);
end