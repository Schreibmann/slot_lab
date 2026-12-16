---
document_id: SLOT-LAB-MODEL-BUILDER-REACT-FLOW-FRONTEND
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-frontend-specification
scope: react-flow-custom-nodes-handles-state-ui
---

# 1. Technology contract

Use the React Flow package `@xyflow/react`. Before adding it, inspect `package.json` and the lockfile. If already installed, use the installed compatible version. If not installed, add it with the existing package manager and lockfile; do not mix package managers or upgrade unrelated dependencies.

Use the existing React, TypeScript, Vite, styling, routing, form, state-management, and testing conventions. Keep strict TypeScript enabled.

Official references:

- https://reactflow.dev/learn/customization/custom-nodes
- https://reactflow.dev/learn/customization/handles
- https://reactflow.dev/examples/interaction/validation
- https://reactflow.dev/api-reference/hooks/use-react-flow

## 2. Suggested component boundaries

Names may be adapted to current repository conventions. Keep responsibilities comparable.

```text
src/
  features/math-lab/model-builder/
    domain/
      graph-schema.ts
      node-registry.ts
      port-types.ts
      graph-validator.ts
      graph-compiler.ts
      graph-migrations.ts
      graph-canonicalization.ts
    application/
      model-builder-service.ts
      model-builder-mode-adapter.ts
      commands.ts
      selectors.ts
    infrastructure/
      offline-model-builder-adapter.ts
      api-model-builder-adapter.ts
      graph-document-mapper.ts
    ui/
      ModelBuilderPage.tsx
      ModelBuilderCanvas.tsx
      ModelBuilderToolbar.tsx
      NodePalette.tsx
      NodeInspector.tsx
      DiagnosticsPanel.tsx
      AnalysisPanel.tsx
      nodes/
        GeometryNode.tsx
        SymbolCatalogNode.tsx
        ReelStripsNode.tsx
        EvaluationNode.tsx
        PaytableNode.tsx
        ScatterNode.tsx
        FreeSpinsNode.tsx
        PayoutPolicyNode.tsx
        ModelOutputNode.tsx
      edges/
        TypedEdge.tsx (only if default edges are insufficient)
    tests/
```

This is a logical organization guide, not permission to move existing modules wholesale. If the repository uses another feature layout, extend that layout consistently.

## 3. React Flow responsibilities

React Flow is responsible for canvas rendering and graph interactions:

- render node and edge arrays;
- drag/move/selection;
- create and delete edges;
- pan/zoom and viewport;
- hit testing and Handle interaction;
- node/edge visual customization.

Application/domain code remains responsible for:

- graph schema and migrations;
- typed port registry;
- connection validation;
- semantic graph state and dirty tracking;
- compilation to `ModelDefinition`;
- Offline/API service selection;
- persistence and lifecycle;
- validation, mathematical analysis, and Emulator handoff.

Do not treat React Flow internal store state as the source of truth for the model lifecycle.

## 4. Custom node implementation

Each semantic node type should have a dedicated React component or a strongly typed shared node renderer. Node components receive validated configuration and editor callbacks. They must not call model persistence or mathematical calculations directly.

Node component requirements:

- stable component identity and stable `nodeTypes` registry outside render;
- explicit TypeScript prop types (no `any`);
- Handles generated from the node registry's port definitions;
- unique Handle IDs corresponding to stable port IDs;
- clear title, category/icon, summary, status, and compact key configuration values;
- selection/focus styles and accessible labels;
- interactive controls inside nodes marked with `nodrag`/`nowheel` where required so typing does not drag or zoom the canvas;
- field edits routed through the builder command/state layer, not by mutating `node.data` directly.

For dynamic handle count or placement, update React Flow node internals after the rendered handles change. Do not use `display: none` for handles whose dimensions React Flow must measure; use an appropriate visibility/opacity treatment.

## 5. Handles and connection validation

- Every Handle has `type` (`source` or `target`), `position`, and stable `id`.
- Any node with multiple handles of the same direction must assign a unique ID to each.
- Edges persist `sourceHandle` and `targetHandle`.
- Do not use typeless/loose handles for semantic model connections.
- `isValidConnection` must call a fast, pure connection validator backed by the node/port registry.
- The domain graph validator must repeat all checks before compile/save/validation/publication.
- Invalid connection attempts should provide a reason, not only silently reject.

Connection checks include port type compatibility, direction, required cardinality, max connection count, duplicates, self-connections, forbidden cycles, and node-specific constraints.

## 6. Edge presentation

Default React Flow edges are acceptable for the first release. Use custom edges only when a clear product requirement exists (for example, type label or validation state on the connection).

If custom edges are implemented:

- preserve source/target Handle anchors;
- expose readable type/label on focus/hover;
- use non-color cues for invalid/warning state;
- avoid expensive React elements on every animation frame;
- include a test for edge selection/deletion and serialization.

## 7. State management

Keep these state categories distinct:

1. **Semantic builder document:** nodes, configs, edges, graph schema version.
2. **Editor layout:** positions, viewport, panel visibility and selection.
3. **Derived state:** compile result, diagnostics, model hash, validation/analysis status.
4. **Persistence state:** dirty/saving/saved/error/conflict and current revision.
5. **Session/service state:** Offline/API adapter, requests, worker/job progress.

Use the existing SLOT LAB state management solution. Do not introduce Zustand or another global state library solely for React Flow if the project already has an adequate store. React Flow's `useNodesState`/`useEdgesState` helpers may be used for a small prototype, but production integration must avoid duplicate unsynchronized copies of graph state.

Node drag events can be high frequency. Batch layout updates and persist after drag stop/debounce. Do not trigger model compilation or mathematical analysis on every pointer movement.

## 8. Canvas and editor controls

Required controls:

- zoom in/out;
- fit view;
- minimap;
- background/grid;
- undo/redo;
- delete selected;
- duplicate selected node where safe;
- save state indicator;
- compile/validate/analyze commands;
- graph diagnostics count and jump-to-error.

Use the existing design system and accessible button/tooltips. Do not hardcode a separate theme palette if SLOT LAB already exposes theme tokens.

## 9. Inspector forms

The inspector is schema-driven from the node registry where feasible. Each field definition includes type, label, default, min/max/enum constraints, precision, help text, and dependency conditions.

- Numeric inputs must preserve exact numeric representations required by the model schema.
- Do not coerce invalid or partial input into a valid value without user confirmation.
- Changes to one field may invalidate dependent fields; show the dependency impact and do not silently reset user data.
- Geometry changes must trigger the existing geometry-dependent validation (paylines, reel strips, All Ways count, etc.).
- Paytable and feature configuration must state stake basis and multiplier semantics.
- Any unsupported field/capability must be unavailable or clearly marked unsupported.

## 10. Integration points

The Model Builder page must obtain its application service through the existing SLOT LAB mode resolver/provider. UI components must not know whether persistence uses a browser store or API.

The editor must call application-level commands for:

- load/create/save draft;
- compile and validate graph;
- create immutable snapshot;
- run exact analysis/Monte Carlo;
- create version and publish;
- preview or open in Emulator.

## 11. Performance requirements

- Keep `nodeTypes`, `edgeTypes`, handlers, and registry-derived static structures stable across renders.
- Memoize expensive selectors and node summaries.
- Do not rerender every node for an unrelated selection/inspector update if avoidable.
- Keep analysis and simulations off the main thread through existing workers or API jobs.
- Set and test practical node/edge document limits based on profiling.
- Avoid persisting every drag frame.
- Use React Flow's recommended mechanisms for viewport queries and node internals rather than reaching into undocumented internal stores.

## 12. Failure and recovery UX

- If loading fails, keep route/page context and offer retry through existing notification patterns.
- If save fails, preserve the in-memory graph and clearly indicate unsaved state.
- If API mode returns a revision conflict, present the existing conflict-resolution pattern; do not overwrite remote state.
- If worker analysis fails, show the error and allow restart without losing the draft.
- If the graph references a node type unsupported by the current engine, preserve the document for recovery/export when safe, but block compilation/publication and explain the compatibility issue.
