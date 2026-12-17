function F = toYalmip(obj)
    %TOYALMIP Concatenate stored pdlmi entries into YALMIP constraints.
    %
    %   Syntax:
    %     F = toYalmip(C)
    %     F = C.toYalmip()
    %
    %   Arguments:
    %     C - pdlmi wrapper containing assembled constraint entries.
    %
    %   Output:
    %     F - Concatenated YALMIP constraint object for optimize, or one
    %         logical for a known pdmat Direct/Pólya certificate.
    %
    %   Example:
    %     P = pdvar(2, {[0 1]}, "symmetric");
    %     F = toYalmip(P <= 0);
    %     known = pdmat([0 1], {1, 2}, Degree=1);
    %     tf = toYalmip(known >= 0);
    %
    %   A false known-data result issues pdlmi:InconclusiveCertificate once
    %   per call; it does not prove violation on the continuous parameter box.
    %   A Gram certificate whose stored entries include a numeric false (for
    %   example a coefficient the multiplier basis cannot reach) also returns
    %   false with this warning instead of an infeasible YALMIP model.

    isLogical = cellfun(@islogical, obj.Constraints);
    % Known-data entries (pdmat, decision-free pdvar, or unreachable Gram
    % coefficients) reduce to one logical before any YALMIP concatenation.
    known = all(cellfun(@(val) all(logical(val), "all"), ...
        obj.Constraints(isLogical)));
    if ~known
        warning('pdlmi:InconclusiveCertificate', ...
            ['The selected sufficient coefficient certificate failed. ' ...
            'This does not prove a violation or indefiniteness over the continuous parameter domain.']);
        F = false;
        return
    end
    if ~isempty(isLogical) && all(isLogical)
        F = true;
        return
    end

    % Keep storage inspectable as one constraint per coefficient and perform
    % the solver-facing concatenation once, in the same stored order; true
    % logical entries carry no information and are dropped.
    F = [obj.Constraints{~isLogical}];
end
