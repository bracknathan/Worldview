# Literature

## Logic and language (neurosymbolic)
- **Olausson et al. (2023): LINC – A Neurosymbolic Approach for Logical Reasoning by Combining Language Models with First-Order Logic Provers.** EMNLP 2023. https://arxiv.org/abs/2310.15164
  An LLM translates language into first-order logic, Prover9 draws the conclusions. Our basic pattern.
- **Fuchs, Kaljurand & Kuhn (2008): Attempto Controlled English for Knowledge Representation.** UZH. https://attempto.ifi.uzh.ch/site/
  Controlled English that translates unambiguously into first-order logic. Candidate for step 1 (formula -> controlled sentence).

## Argument reconstruction
- **Betz & Richardson (2022): DeepA2 – A Modular Framework for Deep Argument Analysis with Pretrained Neural Text2Text Language Models.** *SEM 2022. https://arxiv.org/abs/2110.01509
  Reconstructs informal arguments as valid arguments, adds missing premises, formalizes.
- **Argdown** (Voigt, Betz; DebateLab KIT). https://argdown.org
  Text-based language for argument maps.
- **OVA / Argument Interchange Format (AIF)** (ARG-tech, Dundee; Janier et al. 2014). https://ova.arg-tech.org
  Annotation tool, bipartite graphs with inference and conflict nodes.

## Weighing and formal argumentation
- **Gordon, Prakken & Walton (2007): The Carneades model of argument and burden of proof.** Artificial Intelligence 171. https://tfgordon.github.io/publications/GordonPrakkenWalton2007b.pdf
  Pro and con arguments are weighed against each other with weights and proof standards. Software: https://github.com/carneades/carneades-4
- **Bench-Capon (2003): Persuasion in practical argument using value-based argumentation frameworks.** Journal of Logic and Computation 13(3).
  Arguments promote values; each audience has its own ranking of values and therefore accepts different arguments.
- **Dung (1995): On the acceptability of arguments and its fundamental role in nonmonotonic reasoning, logic programming and n-person games.** Artificial Intelligence 77.
  Foundation of abstract argumentation (attack graphs).

## Planned pipeline logic -> language
1. Formula -> controlled sentence (deterministic, no LLM)
2. An LLM rephrases it more naturally, following fixed translation rules (e.g. Right(x) may be phrased as an "ought" statement)
3. A second LLM translates it back into logic, z3 checks equivalence with the original formula
