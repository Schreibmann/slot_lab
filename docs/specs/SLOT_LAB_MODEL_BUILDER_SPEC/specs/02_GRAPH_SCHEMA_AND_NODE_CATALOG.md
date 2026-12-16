---
document_id: SLOT-LAB-MODEL-BUILDER-GRAPH-SCHEMA
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-domain-ui-contract
scope: graph-document-node-catalog-typed-ports
---

# 1. Graph is an authoring representation, not the mathematical runtime

React Flow nodes and edges express the structure of a mathematical model. They are compiled into the current SLOT LAB `ModelDefinition` schema. The graph document is not a replacement for that schema and is not interpreted as arbitrary executable code.

The graph has two logically separate parts:

- **Semantic graph content:** node types, node configurations, connections, and references that affect the compiled model.
- **Editor layout content:** node positions, viewport, collapsed state, panel state, and other presentation metadata.

Only semantic content contributes to the canonical model definition and its mathematical content hash. Layout-only changes must not change RTP, probability, payouts, version identity, or Emulator behavior.

## 2. Versioned graph document

Persist an application-owned type similar to the following. Exact TypeScript names may follow existing project naming conventions, but the semantic separation is mandatory.

```ts
export interface BuilderGraphDocument {
  schemaVersion: 1;
  builderVersion: string;
  modelRef?: {
    modelId?: string;
    draftId?: string;
    draftRevision?: number;
  };
  metadata: {
    name: string;
    description?: string;
    tags?: string[];
  };
  nodes: BuilderNode[];
  edges: BuilderEdge[];
  viewport?: {
    x: number;
    y: number;
    zoom: number;
  };
  layout?: {
    inspectorWidth?: number;
    paletteCollapsed?: boolean;
  };
}

export interface BuilderNode {
  id: string;
  type: BuilderNodeType;
  position: { x: number; y: number };
  config: Record<string, unknown>;
  ui?: {
    collapsed?: boolean;
    titleOverride?: string;
  };
}

export interface BuilderEdge {
  id: string;
  source: string;
  sourceHandle: string;
  target: string;
  targetHandle: string;
}
```

Rules:

- Node and edge IDs must be unique within the document.
- IDs are stable across save/load and are not array indexes.
- Persist only the fields defined by the application schema. Do not persist transient React Flow fields such as `selected`, `dragging`, `measured`, internal dimensions, event handlers, or runtime store state.
- `config` must be parsed against the exact schema registered for `type`; `Record<string, unknown>` is not permission to accept arbitrary data.
- Unknown schema major versions or unknown semantic node types must be rejected or handled by an explicit migration path. Never silently drop unknown probability-affecting fields.
- Import data is untrusted and must pass size, depth, node-count, edge-count, ID, schema, and value-range checks.

## 3. Typed port contract

Every node type declares a fixed port schema. A port definition includes:

```ts
export type PortDirection = 'input' | 'output';

export interface PortDefinition {
  id: string;
  direction: PortDirection;
  dataType: ModelPortType;
  required: boolean;
  maxConnections?: number;
  description: string;
}
```

Initial logical port types:

- `Geometry`
- `SymbolCatalog`
- `ReelConfiguration`
- `EvaluationRules`
- `Paytable`
- `ScatterRules`
- `FeatureRules`
- `PayoutPolicy`
- `ModelDefinitionFragment`

A connection is valid only when:

1. source node and target node exist;
2. sourceHandle resolves to an output port;
3. targetHandle resolves to an input port;
4. port data types are compatible according to an explicit compatibility map;
5. direction is correct;
6. max-connection constraints are not exceeded;
7. the edge would not create a forbidden cycle;
8. the target does not already have a mutually exclusive input connection;
9. node-specific semantic constraints are satisfied.

Use React Flow's `isValidConnection` for immediate UX feedback, but run the same authoritative checks in the domain graph validator. UI validation is not a persistence or publication security boundary.

## 4. Initial node catalog

The catalog is capability-driven. The registry must be built from supported model-schema and Mathematical Core capabilities. A node must not be active merely because a React component exists.

### 4.1 Geometry node — `model.geometry`

Purpose: declare the reel count and visible row count supported by the active model schema.

Configuration fields:

- `reelCount` — positive integer supported by engine capability;
- `visibleRowCount` — positive integer supported by engine capability;
- optional profile/geometry identifier when the current domain uses one.

Output: `geometry: Geometry`.

The UI must label the dimensions explicitly (for example, `5 reels × 3 rows`). Do not use ambiguous `5×3` notation without labels. Use existing domain values; do not change the project's established geometry semantics.

### 4.2 Symbol Catalog node — `model.symbolCatalog`

Purpose: define the symbol identities and supported semantic roles used by the model.

Configuration fields:

- stable symbol ID;
- display label and optional display asset reference;
- role supported by the engine, such as regular paying symbol, Wild, or Scatter;
- role-specific options only when supported by the current mathematical contract.

Output: `symbols: SymbolCatalog`.

Changing a display-only label/asset must not change mathematical identity. Changing a symbol ID, role, substitution behavior, or probability-bearing property is a mathematical change.

### 4.3 Reel Strips node — `model.reelStrips`

Inputs:

- `geometry: Geometry` (required, one connection);
- `symbols: SymbolCatalog` (required, one connection).

Configuration fields:

- ordered strip per reel, or the existing approved strip-generation configuration if the project already supports it;
- stop-selection rule from the existing supported capability set;
- explicit strip length and symbol-count summary derived from the strip.

Output: `reels: ReelConfiguration`.

The ordered strip is authoritative when the existing engine models probability through virtual reel stops. Symbol counts/weights are not a second implicit runtime probability source. If authoring weights generate an ordered strip, persist the exact generated strip and its generation provenance/seed according to the existing model-definition contract.

### 4.4 Evaluation node — `model.evaluation`

Input:

- `geometry: Geometry` (required).

Configuration:

- evaluation mode supported by the engine, such as `PAYLINES` or `ALL_WAYS`;
- line definitions when `PAYLINES` is selected;
- any supported evaluation options.

Output: `evaluation: EvaluationRules`.

For paylines, each line must contain one in-range row index per reel; duplicate lines and invalid row indexes are rejected. For All Ways, the ways count is derived from geometry and is not editable as an arbitrary number. Other modes remain unavailable until separately specified and implemented.

### 4.5 Paytable node — `model.paytable`

Input:

- `symbols: SymbolCatalog` (required).

Configuration:

- supported symbol/match-count awards;
- exact multiplier values and precision;
- explicitly named payout basis, as defined by the current math contract;
- explicit semantics for missing award entries.

Output: `paytable: Paytable`.

No payout value may be guessed or silently defaulted. Use the existing exact numeric representation and rounding policy.

### 4.6 Scatter node — `feature.scatter`

Input:

- `symbols: SymbolCatalog` (required).

Configuration:

- active/inactive only if the existing engine supports disabling it;
- scatter paytable/thresholds;
- count semantics and stake basis defined by the current math contract.

Output: `scatter: ScatterRules`.

### 4.7 Free Spins node — `feature.freeSpins`

Input:

- `scatter: ScatterRules` (required if the current model uses Scatter-triggered Free Spins).

Configuration:

- awards for supported trigger counts;
- Free Spin payout multiplier or supported bonus parameters;
- retrigger behavior only when explicitly supported by the engine.

Output: `features: FeatureRules`.

The builder must not introduce an unbounded bonus loop. Bonus transitions follow the existing mathematical contract and finite bounds.

### 4.8 Payout Policy node — `model.payoutPolicy`

Inputs:

- `evaluation: EvaluationRules` (required);
- `paytable: Paytable` (required);
- `features: FeatureRules` (optional only when the model schema permits no bonus features).

Configuration:

- target RTP as an optional design target;
- payout scale only through the existing approved calibration mechanism;
- stake policy and payout basis only as supported by the existing model contract.

Output: `payoutPolicy: PayoutPolicy`.

A target is not an achieved metric. Calibration must use the existing mathematical procedure and produce a distinct candidate revision/snapshot; it must never silently change a published model or runtime odds.

### 4.9 Model Output node — `model.output`

This is the single terminal node for a complete graph. It accepts the required definition fragments and assembles the canonical `ModelDefinition`.

Required inputs at minimum:

- `geometry`;
- `reels`;
- `evaluation`;
- `paytable`;
- `payoutPolicy`.

Symbol and feature fragments may be carried through the dependency chain or connected directly, according to the final node-port schema. There must be exactly one Model Output node in a publishable graph.

Output: compiled `ModelDefinition` only in the compiler result; it is not a runtime-executable edge type.

## 5. Node registry contract

Implement a registry independent of React components. It must expose:

- stable node type ID and semantic version;
- display metadata (label, category, description, icon);
- config schema and defaults;
- typed input/output ports;
- engine capability requirements;
- compile contribution/adapter;
- migration function where a prior node config version is supported.

The React `nodeTypes` map binds stable node type IDs to React components. The semantic registry remains usable in unit tests without rendering React.

## 6. Graph constraints

- The publishable semantic graph is a directed acyclic graph (DAG).
- The graph must contain exactly one `model.output` terminal node.
- Required inputs must be connected and have valid configuration.
- Orphan nodes are allowed in drafts but are reported; they block publishable compilation unless explicitly designated as notes/layout-only nodes.
- Duplicate semantic nodes are rejected unless the node type explicitly permits multiple instances (for example, one reel-strip node may represent all reels, while an approved future design may support one strip node per reel).
- Cycles are rejected. Free Spins or other game loops are represented as bounded declarative feature rules, not graph cycles.
- Node and edge count limits must be set using measured UI/performance constraints and enforced on import/API boundaries. Do not use unbounded graph documents.

## 7. Graph-to-model mapping

The compiler maps graph fragments into the existing `ModelDefinition` fields. It must not invent a second model format for the Emulator.

| Graph fragment | Existing domain concept |
|---|---|
| Geometry | `reelCount`, `visibleRowCount` or current equivalent |
| Symbol Catalog | symbol IDs and semantic roles |
| Reel Strips | ordered reel strips / probability source / stop policy |
| Evaluation | paylines or All Ways and evaluator rules |
| Paytable | payout table and stake basis |
| Scatter | Scatter count/payment rules |
| Free Spins | bonus award, multiplier and retrigger policy |
| Payout Policy | target constraints and fixed calibration configuration |
| Model Output | canonical `ModelDefinition` |

The exact field names and mapping must be derived from the current domain types and approved model-definition specification during Stage 0 audit.

## 8. React Flow mapping

- `BuilderNode` maps to a typed React Flow node with `id`, `type`, `position`, and validated `data`.
- Each registered port maps to one `<Handle />` with a stable unique `id` per node and direction.
- `BuilderEdge.sourceHandle` and `targetHandle` must refer to those stable port IDs.
- Node type components are registered through a stable `nodeTypes` object outside render functions.
- Dynamic port-count changes must call React Flow's node-internals update hook after the DOM handles have updated.
- The app must preserve its own `BuilderGraphDocument` as the persistence contract and convert to/from React Flow types through adapters.

## 9. References

Use the official React Flow documentation for current APIs and behavior:

- Custom nodes: https://reactflow.dev/learn/customization/custom-nodes
- Handles: https://reactflow.dev/learn/customization/handles
- Connection validation: https://reactflow.dev/examples/interaction/validation
- Building a flow: https://reactflow.dev/learn/concepts/building-a-flow
