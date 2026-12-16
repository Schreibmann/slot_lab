---
document_id: SLOT-LAB-MODEL-BUILDER-PRODUCT-UX
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-functional-specification
scope: math-lab-visual-model-authoring
---

# 1. Purpose

Model Builder is a visual authoring environment in Math Lab for constructing, inspecting, validating, analyzing, saving, versioning, and publishing declarative mathematical models of virtual slot machines.

The graph editor is an authoring interface. It is not a general-purpose script editor and it is not the runtime that determines game outcomes. A completed graph is compiled into the current SLOT LAB `ModelDefinition` contract and consumed by the existing mathematical engine, analysis tools, simulator, publication lifecycle, and Emulator.

## 2. Product outcomes

A user must be able to:

1. Create a blank model, start from an approved template, or clone a draft/version.
2. Add and configure model nodes through a visual palette and node inspector.
3. Connect compatible typed ports to express model dependencies.
4. See invalid, missing, duplicate, unsupported, or incompatible connections before saving/publishing.
5. Save an incomplete graph as a draft, including graphs that are not yet mathematically valid.
6. Compile the graph into the canonical model definition and inspect the resulting configuration summary.
7. Run structural validation and mathematical analysis supported by the current engine.
8. Run the existing seeded Monte Carlo simulator and inspect empirical evidence separately from theoretical metrics.
9. Create an immutable model version from an exact validated snapshot.
10. Publish an eligible version and select it through the existing Emulator model catalog.
11. Export/import a versioned declarative model-builder document when supported by the existing product import/export conventions.
12. Perform all browser-local workflows in Offline mode without an API.

## 3. Product and safety boundaries

- SLOT LAB remains a virtual, educational and mathematical research environment.
- Currency is `VC` only. No deposits, withdrawals, purchase, redemption, transfer, cash value, payment SDK, casino connection, or real-money wagering is in scope.
- The builder must not implement adaptive odds, loss-responsive odds, player-specific odds, near-miss manipulation, or outcome selection based on UI state.
- The model definition must not contain executable user code.
- Only mechanics supported by the current Mathematical Core and approved model specifications may be offered as active nodes.
- A target RTP is a design constraint, not a claim about achieved RTP. The UI must label target, theoretical, and empirical values distinctly.

## 4. Workspace information architecture

The Model Builder workspace SHOULD use five stable regions, adapted to the existing SLOT LAB design system:

1. **Top command bar:** model name, draft/version identifier, dirty/saved state, current mode indicator if already exposed by the app, undo/redo, save, validate, analyze, preview, create version, publish, import/export.
2. **Node palette:** searchable groups of available nodes. Dragging a node onto the canvas creates a configured node with safe defaults. Unsupported capabilities are hidden or shown disabled with a reason.
3. **Graph canvas:** React Flow surface with pan, zoom, selection, typed Handles, minimap, fit-view, background/grid, multi-select, and contextual actions.
4. **Inspector panel:** edits the selected node's typed configuration. The inspector must use existing form/input components and design tokens. A node may expose a small set of non-complex inline controls, but the inspector is the canonical configuration surface.
5. **Diagnostics and results panel:** graph errors/warnings, validation report, theoretical metrics, simulation progress/results, and links to the affected node/field.

The exact panel placement may follow the current Math Lab layout. Do not introduce a visually unrelated application shell.

## 5. Primary user workflows

### 5.1 Create a model

- User chooses Blank, Template, Clone Draft, or Clone Version.
- The system creates a new logical model identity/draft using the existing lifecycle flow.
- A template/clone copies configuration into independent mutable content and records source lineage where the existing model supports it.
- The canvas opens with either an empty starter graph or the selected template graph.

### 5.2 Edit a graph

- User adds nodes from the palette.
- User connects output Handles to compatible input Handles.
- User selects a node to edit its configuration in the inspector.
- Graph-level diagnostics update after edits, using debounced validation where appropriate.
- A graph can be saved before it is complete or mathematically valid.

### 5.3 Compile and validate

- `Compile` converts the graph into a canonical `ModelDefinition` candidate.
- Structural graph errors block compilation and identify the graph location.
- Domain validation checks the compiled definition against current schema, model capabilities, and mathematical rules.
- Validation results are tied to the exact saved revision/snapshot. A later edit makes the prior result stale for publication.

### 5.4 Analyze and simulate

- The user selects an analysis method supported by the active engine.
- The UI displays method, engine/build, model hash, sample count, seed/algorithm for sampled experiments, elapsed time, and limitations.
- Exact/theoretical and empirical metrics are never merged into one unlabeled value.
- A simulation uses the existing worker/job mechanism for the active mode; do not block the main UI thread.

### 5.5 Preview and publish

- Preview may use an explicitly marked draft snapshot if the existing Emulator supports preview sessions.
- A standard Emulator session uses only a published, compatible, non-withdrawn immutable version, consistent with the existing lifecycle contract.
- Editing a draft cannot mutate an existing version or any session already pinned to it.
- Publish is disabled unless the exact version candidate meets the existing publication policy.

## 6. Canvas interaction requirements

The editor MUST support:

- add node from palette;
- move node and persist position;
- connect/disconnect edges;
- select one or multiple nodes/edges;
- edit node configuration;
- duplicate a node with a new ID and detached connections unless an explicit safe duplication rule exists;
- delete nodes and dependent edges with a visible confirmation/undo path;
- undo/redo graph changes;
- zoom, pan, fit view, minimap, and viewport restore;
- copy/paste or duplicate where compatible with current UX conventions;
- keyboard navigation and keyboard delete/undo where accessible;
- dirty-state tracking and save status.

A node move or viewport change is editor-layout state only. It must not invalidate mathematical validation or alter the canonical model hash. A configuration or connection change that affects compiled model semantics must invalidate affected compiler/validation/analysis results.

## 7. Node status and diagnostic language

Every node may display one of these states:

- `UNCONFIGURED` — required configuration is incomplete;
- `READY` — locally well-formed and connected as required;
- `WARNING` — usable but has a non-blocking issue;
- `ERROR` — invalid configuration or connection;
- `UNSUPPORTED` — current engine does not support the requested capability;
- `STALE` — displayed downstream validation/analysis does not match the current graph revision.

Diagnostics MUST include a stable code, severity, human-readable message, node ID, optional field path, and optional edge ID. A user must be able to click a diagnostic to focus the relevant node and field.

## 8. Responsive and accessibility requirements

- Desktop is the primary graph-authoring target.
- On narrow screens, inspector and palette may become drawers/tabs. The canvas remains usable; do not squeeze all panels into one row.
- Every node configuration field must have a label, accessible name, validation message, and keyboard operability.
- Node type must not be communicated by color alone; include an icon/text/category.
- Focus indication must be visible. The canvas must provide keyboard-accessible alternatives for essential actions.
- Respect reduced-motion preferences for edge/node animations.

## 9. Explicit non-goals for the first implementation

- Arbitrary custom JavaScript nodes or user-defined code execution.
- User-authored node plugins or dynamic module loading.
- Real-time collaborative multi-user graph editing.
- Infinite loops or unrestricted control-flow execution in the graph.
- A second mathematical runtime or a graph-specific payout evaluator.
- New slot mechanics not already supported and specified by the SLOT LAB Mathematical Core.
- Replacing the existing Math Lab lifecycle, offline behavior, storage, API client, or Emulator catalog.

## 10. Completion criteria

The feature is complete when a user can build the approved reference model graph, save it in either existing mode, compile it to the same canonical model definition as the equivalent non-visual configuration, validate and analyze it using the current engine, create an immutable version, and select that version in the existing Emulator flow without changing the model's mathematical behavior.
