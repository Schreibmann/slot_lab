---
document_id: SLOT-LAB-MODEL-BUILDER-LIFECYCLE-INTEGRATION
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-workflow-integration
scope: draft-save-version-publication-emulator
---

# 1. Purpose

Define how the visual graph participates in the existing SLOT LAB model lifecycle. The established lifecycle remains authoritative: mutable drafts, immutable snapshots, validation reports, immutable Model Versions, publication, and Emulator version pinning remain distinct concepts.

## 2. Persisted artifacts

The implementation must distinguish these artifacts:

| Artifact | Mutable? | Purpose |
|---|---:|---|
| `BuilderGraphDocument` | Yes, while editing | Graph structure, node configs, edges, and layout. |
| `ModelDefinition` | Draft-derived; immutable once snapshotted | Canonical mathematical configuration consumed by the current engine. |
| `ModelDraft` | Yes, by revision | Work in progress and provenance. |
| `ModelSnapshot` | No | Exact canonical definition at a specific revision with schema/build metadata and content hash. |
| `ValidationReport` | No | Checks and diagnostics for one exact snapshot. |
| `AnalysisExperiment` / `AnalysisReport` | No after completion | Exact/approximate/sampled results and reproducibility metadata. |
| `ModelVersion` | No | Immutable, validated model definition available for publication. |
| `PublicationRecord` | Lifecycle state only | Makes a compatible version available or withdrawn for new Emulator sessions. |

If the existing persistence model uses different entity names, adapt the mapping without merging these lifecycle semantics.

## 3. Draft save semantics

- Saving an incomplete graph is allowed.
- Graph schema validity is required to persist a structurally readable document, but a draft need not compile or pass mathematical validation.
- Save must include the graph document and, where the application lifecycle requires it, the latest compiled canonical definition or compiler output metadata.
- Every semantic edit must be associated with a draft revision according to current revision semantics.
- Every save in API mode must use optimistic concurrency or the established equivalent.
- Save failure must not discard the current in-memory graph.
- Layout-only edits must not change the canonical mathematical content hash.
- A saved draft is not automatically a Model Version and is not automatically selectable by ordinary Emulator sessions.

## 4. Autosave

Autosave SHOULD use the existing application autosave/debounce pattern. If no such pattern exists, implement a small bounded debounce with explicit save state.

Required states:

- `CLEAN` — no unsaved changes;
- `DIRTY` — edits not yet persisted;
- `SAVING` — save in progress;
- `SAVED` — latest revision persisted;
- `SAVE_ERROR` — latest save failed; graph remains available for retry;
- `CONFLICT` — server revision changed and user must resolve/reload/duplicate according to existing conflict UX.

Autosave must not trigger on every canvas pointer movement. Position updates may be coalesced. Mathematical analysis must not be requested automatically on every keystroke or drag.

## 5. Snapshot and content hashing

A validation or analysis operation must run against an immutable snapshot, never against a mutable live graph or draft object.

The canonical model hash must be computed from the canonical mathematical `ModelDefinition` after schema validation and deterministic serialization. It must exclude:

- React Flow node positions;
- viewport coordinates and zoom;
- selected/focused state;
- panel layout;
- node display-only color/icon/labels unless the current domain definition explicitly treats a field as semantic;
- save timestamps and other editor metadata.

The snapshot must identify:

- model ID and draft ID/revision where applicable;
- graph schema version and builder version;
- model-definition schema version;
- canonical model hash;
- engine/capability version used for validation/analysis;
- creation metadata required by the existing lifecycle contract.

If the existing model lifecycle already defines content hashing/canonicalization, reuse it exactly.

## 6. Validation and analysis linkage

Every report must reference the exact snapshot and semantic hash. When the draft changes:

- prior reports remain readable as historical evidence;
- report status in the current editor becomes `STALE` if the new semantic hash differs;
- a layout-only change does not make mathematical evidence stale if the semantic hash remains identical;
- a stale report cannot authorize creation or publication of a version from a different snapshot.

For Monte Carlo reports, preserve the current RNG contract, seed/algorithm/version, round count, chunking/worker metadata where relevant, and confidence/uncertainty information.

## 7. Version creation and publication

- A Model Version is created only from one exact immutable snapshot and a matching validation report.
- Published versions are immutable. Graph edits create a new draft/revision and then a new version.
- Publishing uses existing backend lifecycle and authorization rules in API mode.
- Offline mode must support a browser-local immutable version and a browser-local Emulator catalog entry after local validation. The UI must mark it as local/demo publication and must not imply that it was published to a shared server catalog.
- Withdrawing a version prevents new ordinary sessions from selecting it but does not invalidate historical sessions, experiments, reports, or replay.

## 8. Emulator integration

The Emulator must consume the canonical `ModelDefinition` or its existing immutable `ModelVersion`/`ModelExecutionPlan` reference, not a live React Flow graph.

Required integration behavior:

1. A published version appears in the Emulator's existing model selector when eligible and engine-compatible.
2. The selector displays version, geometry, evaluation mode, and appropriately labelled model metrics using existing UI patterns.
3. Starting a standard session pins the exact immutable version/hash according to the existing session lifecycle.
4. Later edits to the source draft cannot affect that session.
5. A preview of an unpublished draft is visibly marked as preview/experimental and remains separate from normal standard sessions where the current product supports preview.
6. The same mathematical core/evaluator is used; the builder must not add another game execution path.

## 9. Import and export

The export format must include its schema version and must be declarative. It may include graph layout for editing portability and the canonical model definition for verification, but the canonical definition must be recompiled/revalidated on import.

Import must never trust the included compiled definition or supplied hash. Recompute the semantic hash locally/server-side. Imported data creates a new draft and retains provenance metadata. It must never directly create a published version.

## 10. Retention and deletion

Use existing model retention and delete policies. Deleting a draft must not delete an immutable version or historical session/experiment that references it. A model's logical identity may remain as a tombstone if required by existing foreign-key/history rules.
