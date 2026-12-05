---
document_id: SLOT-LAB-MODEL-BUILDER-FUNCTIONAL-CONTRACT
document_version: 1.1.0
project: SLOT-LAB
language: en
status: design-baseline
normative: true
scope: math-lab-model-authoring-workflow
---

# Model Builder Functional Contract

## 1. Purpose

This document defines the user-facing and domain-level capabilities of Model Builder, the model-authoring workspace inside Math Lab.

Model Builder is a first-class product capability. A user must be able to create a mathematical model, edit its declarative definition, save work in progress, validate and analyze it, create immutable versions, publish eligible versions, and select those versions in Slot Emulator.

This document defines functional behavior and workflow boundaries. It does not prescribe page layouts, component libraries, or exact API routes.

## 2. Primary user outcomes

A user must be able to:

1. create a model from an empty supported definition;
2. create a model from a built-in template;
3. clone an existing draft or immutable version;
4. edit all supported probability-affecting and payout-affecting model properties;
5. save incomplete or invalid work as a draft;
6. receive actionable validation feedback;
7. inspect theoretical metrics where exact or defensible analysis is supported;
8. run reproducible Monte Carlo experiments;
9. compare model revisions and versions;
10. create an immutable version from a validated snapshot;
11. publish and later withdraw a version from new emulator sessions;
12. find and select a published version in Slot Emulator.

## 3. Model workspace

The model workspace should expose:

- stable model identity and user-facing metadata;
- current draft and revision;
- saved snapshots and validation reports;
- immutable versions;
- publication state and emulator availability;
- linked experiments and reports;
- source/template lineage where applicable.

The workspace must distinguish mutable draft state from immutable published state. It must not present a draft as if it were already available in the ordinary emulator catalog.

## 4. Model creation

Supported creation paths:

- **Blank model:** create a new logical model identity with an initial draft.
- **Built-in template:** copy an approved template into a new draft.
- **Clone draft:** copy the selected saved draft revision into a new draft.
- **Clone version:** copy the immutable definition of a selected version into a new draft.

Every clone creates independent mutable content. It must not share a mutable definition object with its source. Source lineage is retained as metadata.

## 5. Editor sections

The initial editor should organize the declarative model definition into explicit sections.

### 5.1 Model metadata

- model name;
- description;
- tags/category;
- user-facing volatility intent (qualitative only);
- target RTP (optional design constraint);
- source template/clone provenance.

Metadata must be distinguished from probability-affecting definition content.

### 5.2 Geometry

Initial supported choices:

- `3×5` — three reels and five visible rows;
- `3×3` — three reels and three visible rows.

The notation is `reel_count × visible_row_count`. Geometry changes invalidate geometry-dependent paylines, All Ways counts, strip windows, exact metrics, and prior validation. The editor must show dependent-field warnings before accepting such a change.

### 5.3 Symbols

The editor supports defining stable symbol IDs, labels, display assets, and semantic roles. Initial roles include regular paying symbols, Wild, and Scatter.

A display label or image change must not alter mathematical symbol identity. A role or substitution-rule change is mathematical and requires a new draft revision and full revalidation.

### 5.4 Reel strips and probability source

For the initial model family, the editor manages one immutable ordered strip per reel. It may provide controlled design-time tools to generate a strip from integer symbol counts/weights, but the generated ordered strip is the actual probability-affecting content. These authoring weights are not a separate runtime probability source and MUST NOT be interpreted as direct weighted cell generation.

The builder must display:

- strip length;
- symbol counts and proportions;
- strip order or a suitable strip visualization;
- stop-selection rule;
- checksum/content identity;
- probability implications of changing order or weights.

Changing counts while preserving order is not assumed to be equivalent. Changing order while preserving counts is also mathematical and requires reanalysis.

### 5.5 Win-evaluation mode

Initial modes:

- `PAYLINES`;
- `ALL_WAYS`.

For Paylines, the builder edits and validates each line as one row index per reel. It must prevent duplicate lines and out-of-range row indices.

For All Ways, the builder displays the derived ways count (`visible_row_count ^ reel_count`) and the applicable match rules. The count is derived, not user-editable.

Future modes such as Cluster Pays and Cascading must remain unavailable until their evaluator capabilities and separate specifications exist.

### 5.6 Paytable

The builder allows supported symbol/match-length awards, exact multipliers, and payout basis to be configured.

It must explain whether a multiplier applies to line stake, way stake, total paid stake, or another named basis. Missing award entries must have explicit semantics. The editor must not silently fill missing values with guessed payouts.

### 5.7 Features and bonus rules

Initial feature controls include Wild substitution, Scatter count/award thresholds, Free Spins awards, Free Spin multipliers, and retrigger policy where supported by the active engine capability.

The editor must display the maximum possible feature sequence length or identify that a supported analytical bound is unavailable. Unbounded feature loops are not allowed.

### 5.8 Stake and payout configuration

The builder configures stake policy, minimum/maximum stakes, stake increment, payout multiplier basis, and optional fixed payout scale/calibration target.

All values must preserve exact arithmetic. The UI may display decimal values but must submit exact decimal/rational representations defined by the schema.

## 6. Draft saving and revisions

The user may save a draft even when validation fails. Saving preserves work; it does not imply correctness or publication eligibility.

Each saved definition change produces a new draft revision or an equivalent immutable revision record. An edit operation includes the expected revision. A stale edit must return a conflict rather than overwrite newer changes.

The UI should clearly indicate unsaved changes, last saved revision, and whether displayed validation/analysis results match the current revision.

## 7. Validation feedback

Validation is requested against a saved immutable snapshot. The report must separate:

- schema errors;
- structural errors;
- semantic/rule conflicts;
- probability-source errors;
- payout/stake errors;
- unsupported engine capabilities;
- mathematical-analysis limitations;
- warnings and acknowledgements.

Each blocking issue should identify the relevant editor section and field where possible. A report for an earlier revision must be marked stale when the draft changes.

## 8. Analysis and calibration workspace

For a saved snapshot, the user may request:

- exact analysis;
- analytical approximation when explicitly supported;
- Monte Carlo simulation;
- fixed payout-scale calibration where mathematically valid;
- sensitivity analysis for supported parameters;
- comparison against another immutable snapshot/version.

The workspace must label evidence classes and show sample size, confidence method, RNG seed/algorithm, and engine version for sampled results.

Calibration must create a new draft revision or candidate snapshot. It must not silently mutate the currently published version or change live gameplay odds.

## 9. Version creation and publication

A validated snapshot may be used to create an immutable Model Version only when it passes the configured publication policy.

The publication workflow must show:

- version identifier;
- content hash;
- validation report and warnings;
- analytical metrics and evidence classes;
- engine compatibility;
- publication channel/status;
- effect on emulator availability.

Publishing makes the exact version available for new standard sessions. It does not change existing sessions.

Withdrawing a version prevents new ordinary sessions from selecting it but preserves historical sessions, reports, and outcomes.

## 10. Emulator integration

The ordinary Emulator model selector lists only published, non-withdrawn, engine-compatible versions.

The selector should expose model name, version, geometry, payout mode, target/theoretical RTP labels where available, and qualitative volatility information with appropriate caveats.

Creating a game session pins the selected version. The user must not be able to alter the model definition from within that session.

An optional Preview action may run a validated or explicitly permitted draft snapshot. Preview sessions must be visibly marked and kept separate from normal published sessions and standard performance reporting.

## 11. Version comparison

Model comparison should distinguish:

- metadata-only changes;
- probability-source changes;
- geometry/evaluator changes;
- paytable/stake changes;
- feature-rule changes;
- calibration changes;
- metric changes and differences in evidence class.

Metrics may be directly compared only when their definitions, stake denominator, and evidence class are compatible. Otherwise the UI must flag the comparison as non-equivalent.

## 12. Export and import

A future export/import capability must use a versioned declarative format. Imported content is untrusted and must be validated before it can create a usable draft.

Import must never create a published version directly. The imported definition enters the normal draft, snapshot, validation, versioning, and publication workflow.

## 13. Explicit non-goals

The initial Model Builder does not provide:

- arbitrary user scripts or executable plugins;
- direct edits to published versions;
- automatic changes to odds based on session outcomes;
- real-money game configuration;
- external casino/slot-machine integration;
- unsupported evaluators represented as generic free-form formulas.

## 14. Acceptance criteria

- [ ] A user can create a blank model, from template, or by cloning.
- [ ] Draft work can be saved before validation succeeds.
- [ ] Every mathematical edit creates a new revision.
- [ ] Geometry and evaluator dependencies are validated.
- [ ] Reel-strip order and probability source are visible and versioned.
- [ ] Paylines and All Ways are editable/inspectable under explicit rules.
- [ ] Unsupported mechanics cannot be selected.
- [ ] Validation and analysis bind to immutable snapshots.
- [ ] Calibration creates a new candidate revision/snapshot.
- [ ] Published versions are immutable and selectable in Emulator.
- [ ] Existing sessions are not changed by later publication or withdrawal.
- [ ] Preview is visibly distinct from normal emulator play.
