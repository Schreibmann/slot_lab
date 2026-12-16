---
document_id: SLOT-LAB-MODEL-BUILDER-DUAL-MODE-INTEGRATION
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-architecture-integration
scope: offline-browser-and-api-mode
---

# 1. Purpose and absolute requirement

Model Builder must operate in both existing SLOT LAB modes:

- **Offline / Browser mode:** the feature works without a backend API and without network access after the application assets have loaded.
- **API mode:** the feature uses the application's existing API configuration, client, transport conventions, backend application services, and persistence contracts.

The implementation MUST follow the existing SLOT LAB mode-selection and service-resolution logic. The agent MUST inspect the current source code and reuse that logic. It MUST NOT introduce a parallel `isOffline` flag, a second mode selector, a new base-URL mechanism, or a separate storage layer if the application already has equivalent infrastructure.

## 2. Required Stage 0 audit

Before implementation, identify and document:

| Concern | Required discovery |
|---|---|
| Mode selection | Existing config/session/runtime capability resolver and all call sites. |
| Offline data | Existing browser state, persistence adapter, local demo initialization/reset, export/import behavior. |
| API transport | Existing API client, base URL, headers/session context, serialization, timeout, cancellation and error normalization. |
| Repository/service pattern | Existing application services, repository interfaces, data hooks and query/cache conventions. |
| Math execution | Current TypeScript domain engine, exact RTP calculator, seeded simulation worker and their input/output types. |
| Backend execution | Existing Go domain/application methods and endpoints, if present, for model authoring, validation, jobs, versions and catalog. |
| Mode-specific behavior | Which existing operations are local-only, server-only, shared, or unavailable in a particular mode. |

The resulting implementation must reuse the discovered mechanism. If no repository abstraction exists, introduce the smallest adapter at the current architectural boundary and document why; do not reorganize unrelated application state.

## 3. Mode resolution and service selection

The UI and graph components must not directly branch on environment variables or make transport decisions. Use the existing application-level resolver to select the Model Builder service implementation.

Conceptual service boundary:

```ts
export interface ModelBuilderApplicationService {
  listModels(): Promise<ModelSummary[]>;
  createDraft(input: CreateDraftInput): Promise<ModelDraft>;
  loadDraft(draftId: string): Promise<ModelDraft>;
  saveDraft(input: SaveDraftInput): Promise<ModelDraft>;
  compileGraph(input: CompileGraphInput): Promise<CompileGraphResult>;
  validateSnapshot(input: ValidateSnapshotInput): Promise<ValidationReport>;
  runAnalysis(input: RunAnalysisInput): Promise<AnalysisResult | AnalysisJob>;
  createVersion(input: CreateVersionInput): Promise<ModelVersion>;
  publishVersion(input: PublishVersionInput): Promise<PublicationResult>;
  exportDocument(draftId: string): Promise<ExportedModelDocument>;
  importDocument(file: unknown): Promise<ModelDraft>;
}
```

This is a logical use-case interface, not a mandate to replace existing services. Adapt names and signatures to current code conventions. The same UI/use cases must work against the existing offline implementation or existing API implementation.

## 4. Offline / Browser mode

### 4.1 Required behavior

Without a backend API, the user must be able to:

- open Model Builder and add/edit/connect nodes;
- inspect and modify node configuration;
- run graph validation and compile to the canonical model definition;
- save/load drafts using the existing browser-local data strategy;
- calculate theoretical metrics supported by the existing browser math engine;
- run seeded Monte Carlo simulation using the existing Web Worker protocol;
- preview the model through the existing local Emulator/domain path where supported;
- create a local immutable model version after local validation passes;
- publish that version to the browser-local Emulator catalog and select it in the local Emulator, with a clear local/demo provenance marker;
- pin the exact local model version to a local Emulator session so later draft edits cannot mutate it;
- export the declarative graph/model document.

Saved Offline drafts and local versions must survive a browser reload according to the existing browser-local persistence strategy. Extend the existing local repository/storage mechanism if required; do not silently downgrade saved models to transient in-memory state. The concrete storage technology must be discovered from the current repository and must not be replaced by a parallel store.

The application must not call `fetch`, XHR, WebSocket, API SDKs, or remote endpoints for operations that the existing Offline mode performs locally. Static application assets may of course be loaded by the hosting platform; the Model Builder itself must not require network access.

### 4.2 Preserve existing local data semantics

The agent must inspect how existing offline data is currently stored and restored. Extend that mechanism for drafts and builder documents. Do not assume localStorage, IndexedDB, or in-memory persistence without checking the current implementation.

If existing Offline mode persists other application data, drafts must use the same established boundary and lifecycle where suitable. If the current mode is intentionally in-memory only, do not silently claim durable persistence; document that behavior and add a compatible local draft store only if the current Model Builder product requirement and existing architecture permit it. Any new store must be versioned, bounded, and covered by migration/clear/reset tests.

### 4.3 Local calculation behavior

Reuse current TypeScript domain functions for the offline profile/model capabilities. The graph compiler must create the exact current domain input type; node components must not calculate payouts or RTP.

Use the existing seeded simulation worker. Do not move large simulation loops onto the browser main thread. Preserve the existing random-source policy: runtime game randomness and reproducible research RNG remain separate.

### 4.4 Offline status and errors

Offline operations should have local success/error semantics consistent with the rest of the application. Do not display a fake API status or pretend data was synced to a server. A locally saved draft must be clearly distinguishable from a server-persisted draft if the UI exposes persistence provenance.

## 5. API mode

### 5.1 Required behavior

When the existing resolver selects API mode:

- model identities/drafts/revisions/snapshots/versions/publication use existing backend model-authoring services or new endpoints added within existing API conventions;
- authoritative validation and mathematical analysis use the existing Go application/math services according to current architecture;
- long-running simulation uses the existing server job/worker contract when configured for API mode;
- published versions are made available through the existing Emulator catalog;
- API errors, stale revisions, conflicts, job status, retries and cancellation use the current app conventions.

Do not invent a new API base URL or authentication/session model. Do not hardcode route strings in React components. Add missing API functionality only after confirming that no compatible endpoint/use case exists.

### 5.2 Logical operations

The following operations must be supported by API mode, mapped onto existing endpoint naming and transport standards:

- list/get model workspace;
- create draft from blank/template/clone;
- load draft and its graph document;
- save draft with optimistic concurrency (`expectedRevision` or the existing equivalent);
- create immutable snapshot from a saved revision;
- validate exact snapshot;
- request exact analysis and/or Monte Carlo job;
- get analysis/job status and cancel where supported;
- create immutable Model Version from an eligible snapshot/report;
- publish/withdraw version;
- list Emulator-eligible published versions;
- import/export versioned declarative documents if already supported or approved.

These are logical use cases, not mandatory REST URL paths. The actual contract must conform to the existing Go API design.

### 5.3 API errors and revision conflicts

- A stale draft save must produce a conflict that is surfaced to the user; it must not overwrite newer server content.
- A validation/analysis request must identify the exact snapshot/hash.
- A network timeout is not proof that the server operation failed. Use existing idempotency/request correlation conventions where the operation can be retried.
- A server error must not be converted into a successful local save or local publication.
- Preserve pending user edits when a request fails; allow retry without losing the graph.

## 6. No silent mode switching / no split-brain

This rule is mandatory.

If API mode has been selected and a request fails, do not silently switch the current model to Offline mode and continue to save/publish a second divergent copy. Display a recoverable error and preserve local unsaved edits.

If the existing product already has an explicit offline fallback or local-draft recovery workflow, reuse it exactly and expose provenance/merge behavior according to that contract. Do not create an automatic synchronization queue or background merge process solely for Model Builder without an approved sync design.

A local draft and a server draft are not the same persistence record merely because they share a model name. Their origin and IDs must remain distinguishable.

## 7. Cross-mode portability

A versioned export/import document may allow moving a draft between Offline and API modes. The import path must:

1. validate file size and JSON shape;
2. validate graph schema and node-config versions;
3. migrate only through explicit known migrations;
4. validate the canonical model schema and engine capabilities;
5. create a new draft in the destination mode;
6. retain source provenance as metadata when appropriate;
7. never import directly as a published Model Version.

Do not automatically sync Offline drafts to API mode unless the existing application already supports an explicit, tested synchronization workflow.

## 8. Browser/API mathematical parity

Offline browser math and API/server math must agree for shared supported model features.

Create conformance fixtures with:

- one or more complete graph documents;
- the expected compiled canonical `ModelDefinition`;
- known validation diagnostics;
- exact analytical outputs for deterministic fixtures where feasible;
- seeded Monte Carlo reproducibility metadata and statistical bounds;
- expected model/content hashes under the canonicalization contract.

The backend and browser implementations must pass the same semantic fixtures when both execute the relevant operation. If only one mode supports an operation, the capability must be explicit in the existing mode capability model and the UI must explain the limitation.

## 9. Mode matrix

| Capability | Offline / Browser | API mode |
|---|---|---|
| Open editor and edit graph | Required | Required |
| Typed connection validation | Required, local | Required, local UX validation plus backend validation |
| Compile to canonical definition | Required, browser | Required, server validation may be authoritative |
| Save/load draft | Existing browser-local strategy | Existing backend persistence |
| Exact analysis | Existing browser engine where supported | Existing server math service where supported |
| Monte Carlo | Existing Web Worker | Existing server job/worker contract |
| Draft preview | Existing local engine/Emulator path | Existing API preview path where available |
| Create immutable version | Required locally from a validated snapshot, using the existing browser persistence pattern | Backend lifecycle contract |
| Publish to Emulator catalog | Required in the browser-local catalog; label local/demo provenance and do not claim server publication | Backend publication service / shared catalog |
| Pin version to Emulator session | Required for local sessions where the current Emulator supports custom models | Required by existing session lifecycle |
| Operate without network | Required | Not required after API mode is selected, except preserved local edits/error UI |

The implementation audit may identify existing capabilities that refine this table. It must not remove the required browser-only Model Builder workflow.

## 10. Security and trust

- Browser graph JSON is untrusted input even when created locally.
- Server validates every graph/model payload independently; never trust client validation for persistence, versioning, or publication.
- Do not execute user-controlled code from graph data.
- Do not expose server RNG secrets or authoritative runtime internals.
- Enforce existing model limits and API authorization rules.
- Keep `VC` virtual-only and preserve the existing no-money boundary.
