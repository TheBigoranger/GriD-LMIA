function tests = test_use_direct
    % Public pdlmi.useDirect: clear any relaxation back to Direct assembly.
    tests = functiontests(localfunctions);
end

function setupOnce(~)
    yalmip("clear");
end

function test_every_relaxation_returns_to_direct(testCase)
    P = pdvar(2, {[0 1 3], [-2 0 4]}, "symmetric", Degree=[2 2]);
    direct = P >= 0;
    wrappers = {direct.usePolya([1 1]), direct.usePutinar([1 1]), ...
        direct.useFullBox([1 1]), direct.useSpPut(2, [1 1]), ...
        direct.useSpBox(2, [1 1])};
    for k = 1:numel(wrappers)
        back = wrappers{k}.useDirect();
        verifyDirectState(testCase, back);
        verifySameConstraints(testCase, back, direct);
        % The relaxed wrapper itself is unchanged (value semantics).
        testCase.verifyGreaterThan(numel(wrappers{k}.Constraints), 0);
    end
end

function test_use_direct_is_idempotent_and_keeps_relation(testCase)
    P = pdvar(1, {[0 2 5]}, Degree=2);
    once = useDirect(P <= 0);
    twice = once.useDirect();
    testCase.verifyEqual(twice.Relation, "<=");
    verifyDirectState(testCase, twice);
    verifySameConstraints(testCase, twice, once);
    E = P == 0;
    eqWrapper = E.useDirect();
    testCase.verifyEqual(eqWrapper.Relation, "==");
    verifySameConstraints(testCase, eqWrapper, E);
    strict = useDirect(P <= 0, "ValidationMode", "strict");
    verifySameConstraints(testCase, strict, once);
end

function test_bad_arguments_are_rejected(testCase)
    P = pdvar(1, {[0 1]});
    C = P >= 0;
    testCase.verifyError(@() C.useDirect(1), "pdlmi:InvalidApplyOptions");
    testCase.verifyError(@() C.useDirect("ValidationMode"), ...
        "pdlmi:InvalidValidationMode");
    testCase.verifyError(@() C.useDirect("ValidationMode", "loose"), ...
        "pdlmi:InvalidValidationMode");
end

function verifyDirectState(testCase, C)
    zero = zeros(1, C.Residual.npar());
    testCase.verifyFalse(C.UsePolya);
    testCase.verifyEqual(C.PolyaDegree, zero);
    testCase.verifyFalse(C.UseFullBoxPreorder);
    testCase.verifyEqual(C.FullBoxOrder, zero);
    testCase.verifyFalse(C.UsePutinar);
    testCase.verifyEqual(C.PutinarOrder, zero);
    testCase.verifyFalse(C.UseSparsePutinar);
    testCase.verifyEqual(C.CliqueSize, 0);
    testCase.verifyFalse(C.UseSparseFullBoxPreorder);
    testCase.verifyEqual(C.BandWidth, 0);
end

function verifySameConstraints(testCase, actual, reference)
    % Direct assembly is deterministic: compare every constraint expression.
    testCase.verifyEqual(numel(actual.Constraints), numel(reference.Constraints));
    for k = 1:numel(reference.Constraints)
        a = sdpvar(actual.Constraints{k});
        r = sdpvar(reference.Constraints{k});
        testCase.verifyEqual(size(a), size(r));
        testCase.verifyEqual(nnz(getbase(a - r)), 0);
    end
end