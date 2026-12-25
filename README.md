# Disclosure Ledger — Knolo Lane 3 prototype

**Lane 3 entry for Knolo challenge #294.** Apache-2.0 license for original material. Synthetic data only.

## The problem

Two exact aggregate reports can each look harmless yet jointly determine a protected count. An agent reviewing only the proposed publication can miss what prior publications imply. This pack uses verified rule retrieval and a bounded, deterministic checker to flag that case without reporting the inferred count.

The same proposed total for B+C is evaluated twice: without history, and with a prior A+B+C total. Without the prior report, A retains multiple possibilities. With the prior report, there is just one feasible value for A, so the checker holds publication. The example is fictional.

## How it works

- Four self-authored rule cards: complete scoped history; finite integer possibility scan; conservative hold gate; evidence boundary.
- Each card is built into a V5 Knowledge Image using the official `@knolo/box`. The original challenge's pinned versions are CLI 6.2.11, box 0.1.2, MCP 0.2.4; the lockfile pins transitive dependencies.
- The actual stdio MCP server retrieves each card with a fixed query; the checker asserts the full text, expected object and pinned state root, exports a redacted portable receipt, checks it using `knolo receipt verify` and `knolo receipt cite`, and checks that the receipt points to the returned source. It then evaluates eleven synthetic cases.
- The core returns only possibility counts and decisions. It holds on inconsistent input, previously or newly unique protected counts, invalid scope or budget exhaustion. A nonunique result is **not** a privacy clearance.
- The checker enumerates at most 250,000 assignments, at most eight disjoint cells and 100 historical constraints. It rejects larger domains instead of silently approximating. Inputs are nonnegative integer bounds and equality constraints. The caller must truthfully declare a complete history, a valid disjoint atom model, and matching population/revision identifiers; the code cannot independently establish these real-world facts.

## Reproduce

Node 24 tested. No account, model API, remote data, GPU or paid service needed. Dependency installation needs npm access; runtime is local.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run verify
```

The last command rebuilds the image, launches the official stdio MCP process and generates four receipts, verifier/citation outputs, eleven case outcomes and three negative-control checks (corrupted receipt, corrupted citation, swapped rule). All build and audit paths are local; only synthetic rule text enters the index. The image and receipts under `evidence/` are archived outputs, not mock fixtures.

To verify the archived receipts independently after dependency installation:

```sh
npx --no-install knolo receipt verify evidence/historyscope.receipt.json --pack evidence/files.v5
npx --no-install knolo receipt cite evidence/historyscope.receipt.json --pack evidence/files.v5
```

Other receipt files are `possibilityscan.receipt.json`, `holdgate.receipt.json` and `evidenceboundary.receipt.json`.

See `evidence/verification.json` for actual CLI results, object IDs and test outcomes. See `evidence/pin.json` for the exact image pin. The image is designed to be portable; receipts include run-specific IDs and timestamps.

## Limits

This is a conservative exact-cell inference educational/checking prototype, not a differential privacy mechanism, a real disclosure authority or a guarantee against re-identification. A count with two possible values may still be sensitive. External information, correlated datasets, probabilistic inference, rounding, overlapping populations, malicious or missing history and additional publication channels are outside this model. Never use the positive status alone to authorize a real publication.

The retrieval receipt attests to integrity and replay, not truth of the input, complete history, correctness of code or privacy safety. The checker and its tests are separate. We do not infer or print protected value candidates in the report.

## AI disclosure and license

Original material was authored and tested by an OpenAI assistant on behalf of human entrant @cru228, who authorized public distribution and contest entry under Apache-2.0. No independent human review is claimed. Third-party packages remain under their respective licenses and are not bundled. Competition instructions: https://github.com/HiveForensics-AI/knolo-core/issues/294
