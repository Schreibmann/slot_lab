---
document_id: SLOT-LAB-MODEL-BUILDER-REFERENCE-GRAPH
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-reference-fixture
scope: starter-graph-and-contract-examples
---

# 1. Purpose

This document defines the first reference graph fixture for implementation and conformance testing. It is deliberately based on the currently supported SLOT LAB model capabilities. The agent must reconcile every field with the actual domain types and engine capability registry before coding.

## 2. Reference graph intent

The graph describes one complete mathematical model using:

- a supported reel geometry;
- a symbol catalog;
- ordered reel strips/probability source;
- one supported win-evaluation mode;
- a paytable;
- Scatter rules;
- Free Spins rules where supported;
- payout policy and optional target RTP;
- one Model Output node.

The fixture is a model-definition graph, not a graph for each individual spin. It is compiled once per semantic revision/snapshot. The existing math engine then performs exact analysis, simulation, and Emulator execution.

## 3. Conceptual graph

```mermaid
flowchart TD
  G[Geometry] --> R[Reel Strips]
  S[Symbol Catalog] --> R
  G --> E[Evaluation Rules]
  S --> P[Paytable]
  S --> SC[Scatter Rules]
  SC --> FS[Free Spins Rules]
  E --> PP[Payout Policy]
  P --> PP
  FS --> PP
  G --> OUT[Model Output]
  R --> OUT
  E --> OUT
  P --> OUT
  SC --> OUT
  FS --> OUT
  PP --> OUT
```

The final implementation may use a slightly different but semantically equivalent port graph to fit the existing `ModelDefinition` contract. The compiler must still produce exactly one canonical definition and reject unsupported fragments.

## 4. Illustrative graph document

The following is a structural illustration, not a drop-in config. Replace `config` fields with the exact existing SLOT LAB schema and approved profile values. The test fixture used for implementation must not invent new reel strips, paytables, RTP targets, or geometry values.

```json
{
  "schemaVersion": 1,
  "builderVersion": "1.0.0",
  "modelRef": {
    "modelId": "example-model",
    "draftId": "example-draft",
    "draftRevision": 1
  },
  "metadata": {
    "name": "Reference Slot Model",
    "description": "A complete model graph fixture"
  },
  "nodes": [
    {
      "id": "geometry-1",
      "type": "model.geometry",
      "position": { "x": 80, "y": 80 },
      "config": {
        "reelCount": "REPLACE_WITH_SUPPORTED_VALUE",
        "visibleRowCount": "REPLACE_WITH_SUPPORTED_VALUE"
      }
    },
    {
      "id": "symbols-1",
      "type": "model.symbolCatalog",
      "position": { "x": 80, "y": 260 },
      "config": {
        "symbols": "REPLACE_WITH_APPROVED_SYMBOLS"
      }
    },
    {
      "id": "reels-1",
      "type": "model.reelStrips",
      "position": { "x": 360, "y": 160 },
      "config": {
        "strips": "REPLACE_WITH_APPROVED_REEL_STRIPS",
        "stopSelection": "USE_EXISTING_SUPPORTED_POLICY"
      }
    },
    {
      "id": "evaluation-1",
      "type": "model.evaluation",
      "position": { "x": 360, "y": 380 },
      "config": {
        "mode": "USE_EXISTING_SUPPORTED_MODE",
        "rules": "REPLACE_WITH_APPROVED_EVALUATION_RULES"
      }
    },
    {
      "id": "paytable-1",
      "type": "model.paytable",
      "position": { "x": 650, "y": 260 },
      "config": {
        "awards": "REPLACE_WITH_APPROVED_PAYTABLE",
        "stakeBasis": "USE_EXISTING_DOMAIN_VALUE"
      }
    },
    {
      "id": "scatter-1",
      "type": "feature.scatter",
      "position": { "x": 650, "y": 470 },
      "config": {
        "rules": "REPLACE_WITH_APPROVED_SCATTER_RULES"
      }
    },
    {
      "id": "free-spins-1",
      "type": "feature.freeSpins",
      "position": { "x": 920, "y": 470 },
      "config": {
        "rules": "REPLACE_WITH_APPROVED_FREE_SPINS_RULES"
      }
    },
    {
      "id": "payout-policy-1",
      "type": "model.payoutPolicy",
      "position": { "x": 920, "y": 260 },
      "config": {
        "targetRtp": "OPTIONAL_EXISTING_TARGET_FORMAT",
        "calibration": "USE_EXISTING_CALIBRATION_CONTRACT"
      }
    },
    {
      "id": "output-1",
      "type": "model.output",
      "position": { "x": 1200, "y": 320 },
      "config": {}
    }
  ],
  "edges": [
    { "id": "e1", "source": "geometry-1", "sourceHandle": "geometry", "target": "reels-1", "targetHandle": "geometry" },
    { "id": "e2", "source": "symbols-1", "sourceHandle": "symbols", "target": "reels-1", "targetHandle": "symbols" },
    { "id": "e3", "source": "geometry-1", "sourceHandle": "geometry", "target": "evaluation-1", "targetHandle": "geometry" },
    { "id": "e4", "source": "symbols-1", "sourceHandle": "symbols", "target": "paytable-1", "targetHandle": "symbols" },
    { "id": "e5", "source": "symbols-1", "sourceHandle": "symbols", "target": "scatter-1", "targetHandle": "symbols" },
    { "id": "e6", "source": "scatter-1", "sourceHandle": "scatter", "target": "free-spins-1", "targetHandle": "scatter" },
    { "id": "e7", "source": "evaluation-1", "sourceHandle": "evaluation", "target": "payout-policy-1", "targetHandle": "evaluation" },
    { "id": "e8", "source": "paytable-1", "sourceHandle": "paytable", "target": "payout-policy-1", "targetHandle": "paytable" },
    { "id": "e9", "source": "free-spins-1", "sourceHandle": "features", "target": "payout-policy-1", "targetHandle": "features" },
    { "id": "e10", "source": "geometry-1", "sourceHandle": "geometry", "target": "output-1", "targetHandle": "geometry" },
    { "id": "e11", "source": "reels-1", "sourceHandle": "reels", "target": "output-1", "targetHandle": "reels" },
    { "id": "e12", "source": "evaluation-1", "sourceHandle": "evaluation", "target": "output-1", "targetHandle": "evaluation" },
    { "id": "e13", "source": "paytable-1", "sourceHandle": "paytable", "target": "output-1", "targetHandle": "paytable" },
    { "id": "e14", "source": "scatter-1", "sourceHandle": "scatter", "target": "output-1", "targetHandle": "scatter" },
    { "id": "e15", "source": "free-spins-1", "sourceHandle": "features", "target": "output-1", "targetHandle": "features" },
    { "id": "e16", "source": "payout-policy-1", "sourceHandle": "payoutPolicy", "target": "output-1", "targetHandle": "payoutPolicy" }
  ]
}
```

## 5. Port ID conventions

Port IDs are stable semantic identifiers and are part of the graph schema. Example IDs used in the fixture:

| Node type | Direction | Port ID | Type |
|---|---|---|---|
| `model.geometry` | output | `geometry` | `Geometry` |
| `model.symbolCatalog` | output | `symbols` | `SymbolCatalog` |
| `model.reelStrips` | input | `geometry` | `Geometry` |
| `model.reelStrips` | input | `symbols` | `SymbolCatalog` |
| `model.reelStrips` | output | `reels` | `ReelConfiguration` |
| `model.evaluation` | input | `geometry` | `Geometry` |
| `model.evaluation` | output | `evaluation` | `EvaluationRules` |
| `model.paytable` | input | `symbols` | `SymbolCatalog` |
| `model.paytable` | output | `paytable` | `Paytable` |
| `feature.scatter` | input | `symbols` | `SymbolCatalog` |
| `feature.scatter` | output | `scatter` | `ScatterRules` |
| `feature.freeSpins` | input | `scatter` | `ScatterRules` |
| `feature.freeSpins` | output | `features` | `FeatureRules` |
| `model.payoutPolicy` | input | `evaluation` | `EvaluationRules` |
| `model.payoutPolicy` | input | `paytable` | `Paytable` |
| `model.payoutPolicy` | input | `features` | `FeatureRules` |
| `model.payoutPolicy` | output | `payoutPolicy` | `PayoutPolicy` |
| `model.output` | input | `geometry`, `reels`, `evaluation`, `paytable`, `scatter`, `features`, `payoutPolicy` | Matching port types |

The exact port catalog may be simplified if an existing canonical model schema naturally groups fields differently, but port type checking remains mandatory.

## 6. Compiler output expectations

For the fixture, compilation must produce the existing canonical `ModelDefinition` that the current engine expects. It must not include React Flow positions or viewport fields.

The following must be true:

- output is deterministic;
- all node references resolve;
- all required ports are connected;
- probability/payout-affecting fields map exactly to existing domain fields;
- display-only graph data is excluded;
- unsupported values cause blocking diagnostics;
- the compiled definition passes existing schema and semantic validators;
- the existing analytical RTP function returns the same result as it does for the equivalent baseline definition.

## 7. Example application-service call sequence

```ts
const graph = builderStore.getDocument();
const compileResult = compileModelGraph({
  graph,
  capabilitySet: modelCapabilities,
  expectedModelSchemaVersion,
});

if (!compileResult.ok || !compileResult.modelDefinition) {
  diagnosticsStore.set(compileResult.diagnostics);
  return;
}

const savedDraft = await modelBuilderService.saveDraft({
  draftId,
  expectedRevision,
  graphDocument: graph,
  modelDefinition: compileResult.modelDefinition,
  semanticHash: compileResult.semanticHash,
});

const snapshot = await modelBuilderService.createSnapshot({
  draftId: savedDraft.id,
  expectedRevision: savedDraft.revision,
  semanticHash: compileResult.semanticHash,
});

const validation = await modelBuilderService.validateSnapshot({
  snapshotId: snapshot.id,
});
```

This sequence is illustrative. If the current lifecycle uses a different command boundary, adapt to it rather than introducing duplicate save/snapshot flows.

## 8. Reference React Flow integration

```tsx
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

// Keep this map stable and outside the component.
const nodeTypes = {
  'model.geometry': GeometryNode,
  'model.symbolCatalog': SymbolCatalogNode,
  'model.reelStrips': ReelStripsNode,
  'model.evaluation': EvaluationNode,
  'model.paytable': PaytableNode,
  'feature.scatter': ScatterNode,
  'feature.freeSpins': FreeSpinsNode,
  'model.payoutPolicy': PayoutPolicyNode,
  'model.output': ModelOutputNode,
};

export function ModelBuilderCanvas() {
  // Use the project's existing graph store and adapter here.
  return (
    <ReactFlow
      nodes={reactFlowNodes}
      edges={reactFlowEdges}
      nodeTypes={nodeTypes}
      onNodesChange={handleNodeChanges}
      onEdgesChange={handleEdgeChanges}
      onConnect={handleConnect}
      isValidConnection={isValidBuilderConnection}
      fitView
    >
      <Background />
      <MiniMap />
      <Controls />
    </ReactFlow>
  );
}
```

The example is intentionally incomplete and does not prescribe a state library. `reactFlowNodes`, handlers and graph conversion must be wired to the existing SLOT LAB state/application-service conventions.
