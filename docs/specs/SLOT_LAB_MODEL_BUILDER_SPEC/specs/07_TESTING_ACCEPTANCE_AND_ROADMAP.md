---
document_id: SLOT-LAB-MODEL-BUILDER-TESTING-ACCEPTANCE
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-quality-contract
scope: tests-acceptance-implementation-roadmap
---

# 1. Test strategy

Tests must verify that the visual authoring layer preserves existing SLOT LAB mathematics and Offline/API behavior. A graph that looks correct but compiles to a different model is a release blocker.

Use the current project's test runner and conventions. The previous browser prototype used Vitest; confirm the current repository setup before adding or changing tools.

## 2. Unit tests — graph schema and registry

Required cases:

- valid document parses;
- unsupported graph schema version is rejected or migrated explicitly;
- duplicate node/edge IDs are rejected;
- unknown node type is reported;
- invalid node config is rejected;
- invalid numeric ranges/precision are rejected;
- unknown port ID or wrong port direction is rejected;
- incompatible port types are rejected;
- required and maximum connection counts are enforced;
- duplicate/self edges and forbidden cycles are rejected;
- missing/duplicate Model Output nodes are rejected;
- orphan nodes and unconnected required inputs produce stable diagnostics;
- document-size and node/edge limits are enforced.

## 3. Unit tests — compiler

- equivalent semantic graphs compile to equivalent canonical `ModelDefinition` values regardless of node positions, viewport, selection, or array ordering where order is not semantically significant;
- graph compilation is deterministic;
- stable topological ordering is used;
- a layout-only edit does not change semantic hash;
- a probability/payout-affecting edit changes semantic hash;
- compiler never mutates graph input;
- unsupported engine capability blocks compilation;
- current domain validator is called and its diagnostics are preserved;
- invalid compilation cannot return a publishable definition.

## 4. Mathematical conformance tests

For each approved supported model profile:

1. Build/import a graph fixture representing the equivalent existing model.
2. Compile it into the canonical model definition.
3. Compare it with the existing canonical config/profile using deep equality after canonicalization.
4. Run existing exact analysis and assert expected mathematical outputs/golden values.
5. Run deterministic seeded simulation fixtures and assert reproducibility under the current RNG contract.
6. Verify no change in reel strips, symbol weights, paytable, stake basis, bonus rules, payout scale, or payout rounding.

Do not create new mathematical expected values by copying rounded UI labels. Use current mathematical specs and source/test fixtures.

## 5. Offline mode integration tests

Run with API/network dependencies disabled or mocked to fail hard.

Required assertions:

- Model Builder page loads.
- User can add, configure, connect, move, save, close/reopen, and edit a draft according to current offline persistence semantics.
- Graph compile/validation works locally.
- Exact analysis works where the browser engine supports it.
- Monte Carlo uses the existing Web Worker and does not block the main thread.
- Local preview/Emulator uses the same current domain engine.
- User can create a locally immutable version from the validated snapshot, publish it to the browser-local Emulator catalog, select it, and start a session pinned to its hash/version.
- Saved local drafts and versions survive reload according to the project's offline persistence contract.
- No API request is attempted by offline graph editing, compile, save, validation, or local simulation.
- Offline state is not mislabeled as server-synced or published.
- Application behavior matches the existing offline mode for reset, clearing data, export/import, and startup.

## 6. API mode integration tests

Use existing API test utilities or an integration environment.

Required assertions:

- mode resolver selects the API adapter exactly as it does for existing features;
- UI uses the established API client and base URL/configuration;
- drafts load/save with expected-revision conflict protection;
- API validation/analysis uses exact snapshot/hash references;
- server errors are surfaced without losing in-memory edits;
- timeout/retry behavior uses existing idempotency/request correlation conventions;
- immutable version creation and publication use the existing lifecycle contract;
- published version appears in Emulator catalog and remains pinned in created sessions;
- failure does not silently switch to local mode or create divergent hidden local copies.

## 7. Browser/API parity tests

For shared supported capabilities, run the same conformance fixture set through browser and backend compiler/validator/math paths. Compare:

- canonical model definition;
- semantic content hash (when canonicalization version is the same);
- graph and model diagnostics;
- exact theoretical metrics;
- deterministic seeded simulation outputs or approved statistical tolerance where cross-runtime numeric behavior differs.

All differences must be explained by an approved numeric/engine-version contract. Unexplained drift is a blocker.

## 8. UI/component and accessibility tests

- palette drag/drop creates the correct node type;
- node selection opens the right inspector section;
- each handle has a unique stable ID;
- valid connections are accepted and invalid connections are rejected with feedback;
- node/edge deletion and undo work;
- node duplication creates a new ID and does not accidentally reuse connections;
- keyboard users can operate essential controls;
- labels and validation messages are accessible;
- node type is not conveyed by color alone;
- narrow layouts expose palette/inspector through usable drawers or tabs;
- viewport and node positions restore correctly after save/load.

## 9. Security and robustness tests

- imported JSON with unknown keys, invalid types, oversized strings, deeply nested objects, too many nodes/edges, invalid IDs, or invalid numeric values is rejected safely;
- no graph field can execute JavaScript or import a module;
- server validates payloads independently of client validation;
- XSS-style labels are rendered as text, not HTML;
- API mode never claims local success after remote failure;
- local data migration does not erase unknown/unrelated application data;
- unsupported old node versions fail safely or migrate through a known migration.

## 10. Required end-to-end acceptance scenario

The following scenario must pass in both supported modes where the mode matrix permits the operation:

1. Open Math Lab and create a draft from an approved template.
2. Open Model Builder.
3. Inspect the graph and confirm all ports and connections.
4. Change one supported parameter (for example a paytable award or strip configuration) through the inspector.
5. Save the draft; confirm the revision/dirty-state behavior.
6. Compile the graph and inspect the resulting canonical model summary.
7. Run validation; verify diagnostics link to the correct node/field.
8. Run theoretical analysis and a seeded Monte Carlo experiment.
9. Confirm target RTP, theoretical RTP, and empirical RTP are separately labelled.
10. Restore the original parameter, save, compile and validate again.
11. Create an immutable version only when validation policy passes.
12. Publish in API mode through the backend; in Offline mode create a local publication in the browser-local Emulator catalog without claiming remote publication.
13. Open the Emulator and select the exact eligible version/profile in the corresponding catalog.
14. Start a session and verify its pinned model hash/version is unchanged after further draft edits.
15. Repeat the mathematical fixture comparison against the pre-builder baseline.

## 11. Release gates

A release is blocked if any of the following is true:

- existing Offline mode no longer works with network disabled;
- the feature introduces a second mode-selection mechanism;
- existing local storage or API conventions are bypassed without justification;
- a graph compiles to a different mathematical model than expected;
- node layout changes model hash or mathematical metrics;
- a stale validation report can authorize publication;
- a draft edit mutates a published version or running Emulator session;
- a user-controlled graph field can execute code;
- API request failure causes silent fallback/split-brain;
- tests/build were not run or failures are not disclosed.

## 12. Phased delivery and Definition of Done

### Phase A — Audit and contracts

Deliver repo audit, graph types, port registry, capability mapping, migration strategy, service interface mapping, and reference graph fixture.

**DoD:** no React Flow UI yet; contract tests pass.

### Phase B — Compiler and domain integration

Deliver graph validator/compiler, canonical model mapper, mathematical conformance fixtures, diagnostics.

**DoD:** compile baseline fixture to the same model definition and metrics as existing SLOT LAB.

### Phase C — Visual editor MVP

Deliver canvas, node palette, custom nodes/handles, inspector, edge checks, undo/redo, diagnostics, and layout persistence.

**DoD:** user can construct and edit the reference graph without API dependency.

### Phase D — Dual-mode persistence and operations

Deliver Offline/API adapters using existing mode logic, draft save/load, validation, analysis, and progress/error states.

**DoD:** offline network-blocked workflow and API contract tests pass.

### Phase E — Lifecycle and Emulator integration

Deliver immutable snapshot/version/publish integration and Emulator selector/session pinning.

**DoD:** exact model version flows from Builder to Emulator without drift.

### Phase F — Hardening

Deliver import/export safety, migration, accessibility, performance, and end-to-end acceptance.

**DoD:** all release gates pass and implementation report identifies all remaining limitations.
