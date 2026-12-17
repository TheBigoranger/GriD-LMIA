function F = vertcat(varargin)
    %VERTCAT Export and concatenate pdlmi and YALMIP constraint lists.
    %
    %   Syntax:
    %     F = [C1; C2; ...]
    %
    %   Output:
    %     F - YALMIP constraint object or list in the original operand order.
    %
    %   Example:
    %     P = pdvar(1, {[0 1]});
    %     F = [P >= 0; P <= 1];
    %
    %   Vertical and horizontal YALMIP constraint concatenation have the same
    %   list semantics. See pdlmi/horzcat for accepted inputs and errors.

    F = horzcat(varargin{:});
end
