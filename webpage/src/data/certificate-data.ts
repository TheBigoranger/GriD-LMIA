export type CertificateKey = "direct" | "polya" | "putinar" | "sparseputinar" | "sparsefullbox" | "fullbox";

export interface CertificateSource {
  key: CertificateKey;
  anchor: "direct" | "polya" | "putinar" | "sparse-putinar" | "sparse-full-box" | "full-box";
  label: string;
  description: string;
  command: string;
  constraintCount: string;
  boundaryNote: string;
  formula: readonly string[];
  detailRoute: string;
  apiRoute: string;
}

export const certificateSources: CertificateSource[] = [
  {
    key: "direct", anchor: "direct", label: "Direct",
    description: "Tests every Bernstein coefficient of the target and adds no unknowns to your model. This is the default state of pdlmi, and the useDirect method restores it after another choice.",
    command: "L",
    constraintCount: "One test for each coefficient, cell, and rate vertex.",
    boundaryNote: "A negative coefficient does not decide the question, except at a corner, where the coefficient is a value of the target.",
    formula: ["C^{(\\vect c)}[\\vect i]\\succeq0"],
    apiRoute: "documents/reference/pdlmi/usedirect/", detailRoute: "documents/math/finite-certificates/direct-and-polya/",
  },
  {
    key: "polya", anchor: "polya", label: "Pólya",
    description: "Writes the same polynomial at a higher Bernstein degree and repeats the Direct test. The new coefficients lie closer to the polynomial. The increment d is the number of added degrees.",
    command: "L.usePolya(d)",
    constraintCount: "One test for each coefficient at the raised degree, cell, and rate vertex.",
    boundaryNote: "The result is inconclusive for this increment. A larger one may succeed.",
    formula: ["\\tilde C^{(\\vect c)}[\\vect i]\\succeq0"],
    apiRoute: "documents/reference/pdlmi/usepolya/", detailRoute: "documents/math/finite-certificates/direct-and-polya/",
  },
  {
    key: "putinar", anchor: "putinar", label: "Putinar",
    description: "Writes the target as a sum of squares plus further sums of squares with weights that are nonnegative on the cell. In one parameter this is the Markov–Lukács form, and in two or more parameters it uses one weight for each parameter. Every sum of squares has an unknown PSD Gram matrix.",
    command: "L.usePutinar()",
    constraintCount: "One PSD block for each term plus one identity for each coefficient at the matching degree, repeated for every cell and rate vertex.",
    boundaryNote: "With one parameter the minimum order is already exact, up to solver tolerance, so a larger order does not help. Change the grid or the degree of the decision function. With two or more parameters a failure is inconclusive, and a larger order may succeed.",
    formula: [
      "\\ell=1:\\;r_{1,\\min}=\\lfloor M_1/2\\rfloor",
      "M_1\\text{ even}:\\;S=S_0+\\alpha(1-\\alpha)S_1",
      "M_1\\text{ odd}:\\;S=(1-\\alpha)S_0+\\alpha S_1",
      "\\ell\\ge2:\\;S=S_0+\\sum_{s=1}^{\\ell}\\alpha_s(1-\\alpha_s)S_s",
      "\\ell\\ge2:\\;\\vect r_{\\min}=\\lceil \\vect M/2\\rceil",
    ],
    apiRoute: "documents/reference/pdlmi/useputinar/", detailRoute: "documents/math/finite-certificates/markov-lukacs-and-putinar/",
  },
  {
    key: "sparseputinar", anchor: "sparse-putinar", label: "SparsePutinar",
    description: "Keeps the terms of Putinar and splits each Gram matrix into small overlapping blocks, one for each of the tensor windows. The window side b is the CliqueSize argument. Smaller windows give smaller PSD blocks and can certify fewer targets. Below, a is the Gram degree of one term.",
    command: "L.useSpPut()",
    constraintCount: "One PSD block for each window plus the identities of Putinar.",
    boundaryNote: "The result is inconclusive. Try a larger window or order. With two or more parameters, b = 1 can fail on a target that Direct accepts.",
    formula: [
      "w_s=\\min\\{b,a_s+1\\}",
      "\\text{block side: }n\\prod_{s=1}^{\\ell}w_s",
      "\\text{windows: }\\prod_{s=1}^{\\ell}(a_s-w_s+2)",
    ],
    apiRoute: "documents/reference/pdlmi/usespput/", detailRoute: "documents/math/finite-certificates/sparseputinar/",
  },
  {
    key: "sparsefullbox", anchor: "sparse-full-box", label: "SparseFullBox",
    description: "Keeps the terms of FullBox and splits each Gram matrix into sliding tensor windows, the same overlapping windows as in SparsePutinar. The window side w is the BandWidth argument. Side one returns Direct, and a side that covers every Gram basis returns FullBox.",
    command: "L.useSpBox()",
    constraintCount: "One PSD block for each window plus the identities of FullBox.",
    boundaryNote: "The result is inconclusive. Try a larger window or order.",
    formula: [
      "w=1:\\;\\text{Direct}",
      "1<w<\\max_{s=1}^{\\ell}(r_s+1):\\;Q_{J,\\vect u}\\succeq0",
      "w\\ge\\max_{s=1}^{\\ell}(r_s+1):\\;\\text{FullBox}",
    ],
    apiRoute: "documents/reference/pdlmi/usespbox/", detailRoute: "documents/math/finite-certificates/sparsefullbox-and-fullbox/",
  },
  {
    key: "fullbox", anchor: "full-box", label: "FullBox",
    description: "Adds to Putinar one term for every product of the weights, such as α₁(1−α₁)·α₂(1−α₂). With one parameter there is only one weight, so FullBox and Putinar coincide.",
    command: "L.useFullBox()",
    constraintCount: "One PSD block for each term plus one identity for each coefficient at the matching degree, repeated for every cell and rate vertex.",
    boundaryNote: "With one parameter the minimum order is already exact, up to solver tolerance, so a larger order does not help. Change the grid or the degree of the decision function. With two or more parameters a failure is inconclusive, and a larger order may succeed.",
    formula: ["S=\\sum_{J\\subseteq\\{1,\\ldots,\\ell\\}}\\Bigl(\\prod_{s\\in J}\\alpha_s(1-\\alpha_s)\\Bigr)S_J"],
    apiRoute: "documents/reference/pdlmi/usefullbox/", detailRoute: "documents/math/finite-certificates/sparsefullbox-and-fullbox/",
  },
];
