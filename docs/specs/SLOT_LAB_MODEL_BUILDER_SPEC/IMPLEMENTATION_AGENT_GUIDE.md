---
document_id: SLOT-LAB-MODEL-BUILDER-IMPLEMENTATION-GUIDE
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-implementation-guide
scope: react-flow-model-builder
---

# SLOT LAB — Model Builder Implementation Agent Guide

## 1. Mission

Implement a visual mathematical-model authoring workspace inside the existing SLOT LAB Math Lab. Use React Flow (`@xyflow/react`) for graph editing and compile the graph into the existing declarative SLOT LAB `ModelDefinition` contract.

The implementation must preserve the application's existing browser-only Offline mode and its existing API-enabled mode. This is an extension to the current product, not a rewrite of application architecture.

## 2. Mandatory repository reconnaissance — do this before coding

The agent MUST inspect the current repository, not rely on an old archive or on these specifications as a substitute for source inspection.

1. Read the root README and every current implementation, architecture, model-definition, lifecycle, persistence, API, and mathematical specification related to SLOT LAB.
2. Inspect Git status and identify user changes. Do not overwrite or reset unrelated work.
3. Trace the existing mode selection mechanism end-to-end: where Offline/API mode is detected or configured, how capabilities are exposed, and how mode-specific services are selected.
4. Trace all existing browser-only persistence mechanisms, if any. Identify whether the current implementation uses in-memory state, localStorage, IndexedDB, files, browser database, or an existing repository abstraction. Do not assume one.
5. Trace the existing API client, base URL/configuration, authentication or session context if present, request/error normalization, retry conventions, and API DTOs.
6. Trace the current Math Lab / Emulator domain functions: model config types, reel and symbol definitions, evaluator, payout rules, RTP analytics, seeded simulator, Web Worker protocol, and tests.
7. Identify whether Go API endpoints for model drafts, validation, analysis, snapshots, versions, publication, and catalog already exist. Reuse them where compatible. Do not create duplicate endpoints or new URL conventions before inspecting the current API.
8. Identify existing app navigation, layout, design tokens, form controls, notifications, modal conventions, state management, and test utilities. Reuse them.
9. Record the actual supported geometry and model capabilities from code and approved model specs. Do not infer them from labels or old screenshots.
10. Produce a concise audit note mapping each requirement in this package to the existing code path or to a planned addition.

The agent MUST NOT begin implementation until the audit has identified the current Offline/API mechanism and the existing model-definition contract.

## 3. Non-negotiable implementation rules

- Preserve the existing Offline/API mode resolver. Do not add a second mode switch, environment flag, or fallback mechanism when an equivalent one already exists.
- Preserve the existing Offline mode behavior. The Model Builder must remain usable with network access disabled.
- Reuse the current browser mathematical engine in Offline mode. Do not reimplement formulas in React Flow node components.
- In API mode, use the existing API client and server-side application services for operations that are server-authoritative in the current architecture.
- Use one versioned declarative model definition for both modes. Keep editor-only layout data separate from mathematical content.
- Keep graph editing, graph validation, graph compilation, model persistence, mathematical analysis, and model publication in separate modules.
- Do not persist React Flow runtime objects wholesale. Map them to a versioned application-owned `BuilderGraphDocument`.
- Do not introduce arbitrary code execution, `eval`, `Function`, user scripts, dynamic imports, or plugin execution.
- Do not alter mathematical behavior or existing profile defaults as part of this UI task.
- Keep TypeScript strict mode enabled; avoid `any`; validate imported/untrusted JSON at runtime.
- Keep dependencies minimal. Add `@xyflow/react` only if it is not already present; do not add a second graph library.

## 4. Required implementation sequence

Implement in small, testable stages. Do not combine the entire feature into one large change.

### Stage 0 — Repository and mode audit

Deliver an audit note and implementation plan. Include concrete file paths for mode resolution, offline persistence, API client, math engine, model types, and tests. Identify unresolved contract conflicts.

**Exit gate:** Offline and API paths are understood; no duplicate mode/persistence/API architecture is proposed.

### Stage 1 — Domain graph contract

Add application-owned graph schema types, node registry metadata, typed ports, graph migration/versioning, and import validation. No visual editor yet.

**Exit gate:** Graph documents are validatable and serializable without React or React Flow imports.

### Stage 2 — Graph compiler and domain adapters

Implement deterministic graph validation and compilation into the existing `ModelDefinition`. Reuse current domain functions and capability definitions. Add golden fixtures proving a graph compiles to the expected canonical definition.

**Exit gate:** Graph compilation is deterministic, rejects unsupported mechanics, and does not change mathematical results.

### Stage 3 — React Flow editor

Implement canvas, node palette, custom nodes/handles, edge validation, selection, node inspector, diagnostics, viewport controls, and graph state integration. The editor must work with a local in-memory graph before persistence is connected.

**Exit gate:** Users can build and edit the reference graph; invalid connections are blocked or clearly diagnosed.

### Stage 4 — Offline/API repository integration

Connect the same application use cases to the existing Offline and API adapters. Follow the established mode selection and storage behavior. Do not add silent mode switching or background synchronization unless already supported by the product.

**Exit gate:** The same workflows work in Offline mode with network disabled and in API mode through existing backend contracts.

### Stage 5 — Save, validation, analysis, and Emulator handoff

Implement draft saving, revisions, snapshots, validation reports, analysis/Monte Carlo requests, immutable version creation, publication, and the existing Emulator model catalog integration.

**Exit gate:** The model selected by Emulator is exactly the validated immutable definition created by Model Builder.

### Stage 6 — Hardening and release

Complete unit, component, integration, conformance, offline-network-blocked, API-contract, accessibility, and build tests. Test migrations and error states.

**Exit gate:** All acceptance criteria in `specs/07_TESTING_ACCEPTANCE_AND_ROADMAP.md` pass.

## 5. Agent reporting requirements

At each stage, report:

- requirements completed and exact files changed;
- existing project mechanisms reused;
- any deviation and its technical justification;
- commands actually run and their outcomes;
- tests not run or behavior not verified;
- migrations or compatibility impacts.

Never claim a test, build, offline check, or API integration succeeded unless it was actually executed and its result inspected.
