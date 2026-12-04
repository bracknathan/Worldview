# Literatur Worldview

## Logik und Sprache (neurosymbolisch)
- **Olausson et al. (2023): LINC – A Neurosymbolic Approach for Logical Reasoning by Combining Language Models with First-Order Logic Provers.** EMNLP 2023. https://arxiv.org/abs/2310.15164
  LLM übersetzt Sprache in Prädikatenlogik, Prover9 zieht die Schlüsse. Unser Grundmuster.
- **Fuchs, Kaljurand & Kuhn (2008): Attempto Controlled English for Knowledge Representation.** UZH. https://attempto.ifi.uzh.ch/site/
  Kontrolliertes Englisch, eindeutig in Prädikatenlogik übersetzbar. Kandidat für Schritt 1 (Formel -> kontrollierter Satz).

## Argumentrekonstruktion
- **Betz & Richardson (2022): DeepA2 – A Modular Framework for Deep Argument Analysis with Pretrained Neural Text2Text Language Models.** *SEM 2022. https://arxiv.org/abs/2110.01509
  Rekonstruiert informelle Argumente als gültige Argumente, ergänzt fehlende Prämissen, formalisiert.
- **Argdown** (Voigt, Betz; DebateLab KIT). https://argdown.org
  Textbasierte Sprache für Argumentkarten.
- **OVA / Argument Interchange Format (AIF)** (ARG-tech, Dundee; Janier et al. 2014). https://ova.arg-tech.org
  Annotationstool, bipartite Graphen mit Inferenz- und Konfliktknoten.

## Abwägen und formale Argumentation
- **Gordon, Prakken & Walton (2007): The Carneades model of argument and burden of proof.** Artificial Intelligence 171. https://tfgordon.github.io/publications/GordonPrakkenWalton2007b.pdf
  Pro- und Contra-Argumente werden mit Gewichten und Beweisstandards gegeneinander abgewogen. Software: https://github.com/carneades/carneades-4
- **Bench-Capon (2003): Persuasion in practical argument using value-based argumentation frameworks.** Journal of Logic and Computation 13(3).
  Argumente fördern Werte; jede Zielgruppe ("audience") hat eine eigene Rangordnung der Werte und akzeptiert darum andere Argumente.
- **Dung (1995): On the acceptability of arguments and its fundamental role in nonmonotonic reasoning, logic programming and n-person games.** Artificial Intelligence 77.
  Grundlage der abstrakten Argumentation (Angriffsgraphen).

## Geplante Pipeline Logik -> Sprache
1. Formel -> kontrollierter Satz (deterministisch, ohne LLM)
2. LLM formuliert schöner, nach festen Übersetzungsregeln (z.B. Right(x) darf als Soll-Aufforderung formuliert werden)
3. Zweites LLM übersetzt zurück in Logik, z3 prüft Äquivalenz mit der Originalformel
