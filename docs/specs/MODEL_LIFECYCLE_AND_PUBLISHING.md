---
document_id: SLOT-LAB-MODEL-LIFECYCLE-AND-PUBLISHING
document_version: 1.1.0
project: SLOT-LAB
language: en
status: domain-workflow-specification
normative: true
scope: model-authoring-validation-versioning-publication
related_documents:
  - ARCHITECTURE_CONCEPT.md
  - DOMAIN_MODEL.md
  - 04_MODEL_DEFINITION_CONTRACT.md
  - 07_ANALYTICS_AND_STATISTICAL_CONTRACT.md
  - 11_PERSISTENCE_AND_CONSISTENCY_CONTRACT.md
---

# SLOT LAB — Model Lifecycle and Publishing

## 1. Purpose

This document defines the user and domain workflow for creating, editing, validating, versioning, publishing, withdrawing, and selecting mathematical models.

It establishes the contract between Model Builder, Math Lab, the model catalog, and Slot Emulator. It does not prescribe UI layouts, database schema, API routes, or implementation packages.

## 2. Lifecycle Overview

A model has a stable logical identity. Users make changes in mutable drafts. Validation runs against an immutable snapshot of one exact draft revision. An eligible snapshot can be frozen into an immutable Model Version and published. The emulator selects published versions and pins one version to each standard session.

```mermaid
flowchart TD
    Identity[Create Math Model] --> Draft[Create or clone Model Draft]
    Draft --> Edit[Edit declarative Model Definition]
    Edit --> Save[Save draft revision]
    Save --> Snapshot[Create immutable snapshot]
    Snapshot --> Validate[Run validation and analysis]
    Validate -->|Failed| ReportFail[Review errors and warnings]
    ReportFail --> Edit
    Validate -->|Passed| Candidate[Create immutable Model Version]
    Candidate --> Publish[Publish to emulator catalog]
    Publish --> Available[Version available for new sessions]
    Available --> Session[Create Game Session pinned to version]
    Available --> Withdraw[Optionally withdraw from new sessions]
    Withdraw --> Historical[Historical sessions and experiments remain valid]
```

## 3. Creating a Model

A user may create a model through one of these paths:

1. create a new empty model and draft;
2. create a draft from a built-in Model Template;
3. clone an existing draft;
4. clone an immutable Model Version into a new draft.

Cloning MUST copy the source definition into a new mutable draft. It MUST NOT mutate the source model, draft, or version.

The new draft must retain provenance metadata identifying the source when available. Provenance is informational and does not imply shared mutable state.

## 4. Editing and Saving Drafts

### 4.1. Draft definition

The Model Builder edits a declarative Model Definition. At a minimum, a definition must be able to express all supported probability-affecting and payout-affecting properties, including:

- geometry (`reel_count` and `visible_row_count`);
- symbol set and symbol semantics;
- reel strips or another explicitly supported probability source;
- stop-selection and visible-window rules;
- evaluation mode and its rules;
- paytable and stake basis;
- Wild, Scatter, Free Spins, multipliers, and other supported features;
- target constraints such as target RTP, where applicable;
- model-schema version and engine compatibility requirements.

### 4.2. Revision semantics

Every saved change to the model definition MUST advance the draft revision. A revision identifies one exact saved state.

Changes to descriptive metadata that do not affect probabilities or payouts may be tracked separately, but the system must still preserve the exact metadata snapshot used for reports and published versions where it is user-visible.

### 4.3. Draft persistence

A saved draft is durable work-in-progress. Saving a draft does not imply:

- that the definition is structurally valid;
- that the model is mathematically valid;
- that target metrics have been achieved;
- that the model is publishable;
- that the model is selectable in the ordinary emulator catalog.

## 5. Immutable Snapshot Creation

Before validation or an experiment, the system creates a canonical immutable snapshot of the exact draft revision.

The snapshot must have:

- a stable reference;
- a canonical serialization or equivalent deterministic representation;
- a content hash;
- a model-definition schema version;
- the exact draft revision from which it was created.

The hash must be computed from all probability-affecting and payout-affecting data and any other fields required to reproduce the report. If the serialization format changes, the schema version and canonicalization rules must make that change explicit.

Validation and simulation jobs MUST read the snapshot, not the live mutable draft.

## 6. Validation Workflow

### 6.1. Validation categories

Validation should report separate categories rather than one opaque pass/fail flag:

1. **Schema validation:** required fields, types, enum values, and supported schema version.
2. **Structural validation:** geometry consistency, reel definitions, symbol references, paytable completeness, and feature dependencies.
3. **Semantic validation:** evaluation rules, stake accounting, Wild/Scatter interactions, bonus transitions, and payout interpretation.
4. **Probability validation:** non-negative weights, valid strip lengths, normalized probability sources, and valid stop-selection rules.
5. **Mathematical validation:** payout reachability, exact or defensible analytical calculations where supported, and consistency of derived metrics.
6. **Engine compatibility:** whether the deployed mathematical engine supports the definition's schema and feature set.
7. **Statistical evidence:** optional simulation results, clearly labelled as empirical and accompanied by sample size and uncertainty.

### 6.2. Validation outcomes

A completed Validation Report has one of these statuses:

- `PASSED`;
- `PASSED_WITH_WARNINGS`;
- `FAILED`.

A report MUST include:

- snapshot reference and content hash;
- draft identifier and revision;
- model-definition schema version;
- engine build and validation rule-set version;
- each check's result;
- blocking errors;
- non-blocking warnings;
- metrics computed during validation, with their method labels.

### 6.3. Stale validation protection

A validation result can authorize publication only if it matches the exact snapshot used to create the candidate Model Version.

If the draft changes after validation, the previous report remains available as historical evidence, but it MUST NOT authorize publication of the new revision.

### 6.4. Empirical evidence is not mathematical proof

A Monte Carlo estimate that happens to be close to a target RTP does not by itself prove a model's theoretical RTP. Validation must distinguish mathematical checks from sampled estimates.

A model may be publishable even if some theoretical metrics are unavailable, but only when the required validation policy explicitly allows that limitation and the limitation is visible to the user. Publication policy must not silently equate "not calculated" with "passed".

## 7. Creating a Model Version

A Model Version is created from one exact immutable snapshot.

It must capture:

- parent Math Model identifier;
- version identifier or version label;
- complete immutable Model Definition;
- canonical content hash;
- source draft identifier and revision;
- matching Validation Report reference;
- schema compatibility information;
- creation metadata.

The version is immutable after creation. Its display name may be presented through catalog metadata, but probability-affecting fields cannot be edited in place.

A compatible immutable `ModelExecutionPlan` may be compiled from the snapshot for a specific engine build. The plan is derived/cacheable data and is not part of the user-editable definition. Its snapshot hash and engine/compiler versions must be verified before use. A plan mismatch must cause recompilation or an explicit incompatibility error, never silent execution with stale derived data.

A new mathematical change always follows this path:

`published version -> clone to draft -> edit -> validate -> create new version -> publish`

There is no in-place update operation for an existing Model Version.

## 8. Publication Rules

### 8.1. Eligibility

A Model Version may be published only when:

- it references an immutable snapshot;
- a passing Validation Report matches the exact snapshot hash;
- the model-definition schema is supported;
- the current mathematical engine declares compatibility;
- all publication-blocking warnings or required acknowledgements have been resolved according to policy.

### 8.2. Publication record

Publication is a separate domain fact. It references the immutable version and the catalog/release channel where it becomes available.

A publication record must capture who or what initiated publication when identity metadata is available, the publication time, and the exact version reference.

### 8.3. Multiple published versions

More than one version of a Math Model may remain published and selectable. The catalog may identify a recommended or default version, but it must not silently rewrite existing sessions.

The product may later define release channels such as `stable`, `experimental`, or `archived`; these are catalog policies, not mathematical properties of a model.

### 8.4. Withdrawal

A published version may be withdrawn from new session selection. Withdrawal:

- prevents new ordinary sessions from selecting the version;
- does not delete the version;
- does not modify the version content or hash;
- does not invalidate already-created sessions;
- does not invalidate historical reports or experiments;
- must be recorded with a timestamp and optional reason.

## 9. Emulator Selection and Version Pinning

The ordinary emulator catalog MUST show only versions that are:

- published;
- not withdrawn from the relevant catalog;
- compatible with the deployed mathematical engine;
- allowed by the current catalog policy.

When a standard Game Session is created, it MUST pin one exact Model Version identifier and content hash. The emulator must display enough information to identify the selected model and version.

A session continues to use its pinned version even when:

- a newer version is published;
- the old version is withdrawn from new sessions;
- the source draft is edited;
- catalog ordering or recommendation changes.

Changing a session's selected model is not a hidden configuration update. The default rule is to create a new session.

## 10. Experimental Preview

An experimental preview may execute an immutable snapshot of a draft that has not been published, subject to engine compatibility and preview-specific validation.

Preview requirements:

- the session must be explicitly marked `PREVIEW`;
- its source snapshot hash and draft revision must be recorded;
- its UI must distinguish it from a standard session;
- it must not appear as a normal published model session;
- it must not cause a draft to become published;
- it must not mutate the source draft;
- its results must remain attributable to the exact snapshot.

A preview is a research capability, not a shortcut around publication requirements.

## 11. Version Compatibility

A model version identifies its model-definition schema and compatibility requirements. The mathematical engine identifies the schema and feature semantics it supports.

Before validation, publication, or session creation, compatibility must be checked explicitly.

An engine upgrade must not silently change the semantics of an already-published model. If the new engine changes mathematical behavior, the change must be treated as a compatibility-breaking mathematical change and must be documented and tested. Historical reports continue to identify the engine build originally used.

## 12. Model Lifecycle Invariants

1. A draft is mutable; a Model Version is immutable.
2. Validation applies to an exact snapshot hash.
3. A changed draft revision requires fresh validation before publication.
4. Publication never mutates the Model Version.
5. A Model Version cannot be selected for ordinary gameplay unless published and eligible.
6. A standard session pins an exact version.
7. A withdrawn version remains available for historical references.
8. A preview session is explicitly distinguishable from a standard session.
9. Experiments capture immutable input snapshots.
10. No player-specific or history-based probability adaptation is permitted.

## 13. Acceptance Criteria

- [ ] A user can create a model from scratch.
- [ ] A user can create a model from a template.
- [ ] A user can clone a draft or immutable version without modifying its source.
- [ ] The builder saves drafts and increments revisions when the definition changes.
- [ ] Validation is performed against an immutable snapshot.
- [ ] Validation reports contain snapshot hash, engine build, rule-set version, errors, and warnings.
- [ ] A stale report cannot authorize a changed draft revision.
- [ ] An eligible snapshot can become an immutable Model Version.
- [ ] A published version cannot be edited in place.
- [ ] The emulator catalog lists only eligible published versions.
- [ ] A standard session pins one exact published version.
- [ ] Withdrawal blocks new selection without breaking historical references.
- [ ] A draft preview is explicitly marked and remains separate from normal emulator play.
