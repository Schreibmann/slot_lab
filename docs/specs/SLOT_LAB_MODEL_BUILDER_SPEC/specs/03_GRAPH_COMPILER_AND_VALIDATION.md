---
document_id: SLOT-LAB-MODEL-BUILDER-COMPILER-VALIDATION
document_version: 1.0.0
project: SLOT-LAB
language: en
status: normative-domain-contract
scope: graph-compilation-validation-mathematical-integration
---

# 1. Purpose

Define the deterministic transformation from a visual `BuilderGraphDocument` into the existing SLOT LAB canonical `ModelDefinition`, and define validation boundaries between graph structure, model semantics, mathematics, and publication.

## 2. Compiler boundary

The compiler is a pure application/domain service. It must not depend on React, React Flow, browser DOM, HTTP, PostgreSQL, or UI state.

Conceptual API:

```ts
export interface CompileGraphRequest {
  graph: BuilderGraphDocument;
  capabilitySet: ModelEngineCapabilities;
  expectedModelSchemaVersion: string;
}

export interface CompileGraphResult {
  ok: boolean;
  modelDefinition?: ModelDefinition;
  canonicalSemanticGraph?: CanonicalSemanticGraph;
  diagnostics: BuilderDiagnostic[];
  semanticHash?: string;
}

export function compileModelGraph(
  request: CompileGraphRequest,
): CompileGraphResult;
```

The actual `ModelDefinition` and capability types must be imported from the existing domain contract, not redefined here.

## 3. Compilation algorithm

The compiler must execute the following deterministic steps:

1. Parse the graph document against its graph schema version.
2. Resolve every node type through the registered semantic node registry.
3. Validate node IDs, edge IDs, config schemas, numeric bounds, and supported node config versions.
4. Resolve source and target port IDs and verify their declared directions and types.
5. Build adjacency indexes and validate connection multiplicity.
6. Detect duplicate edges, missing references, orphan nodes, required-input gaps, and invalid cycles.
7. Perform deterministic topological ordering. When multiple nodes are independent, use a stable tie-break (for example, node ID) so compilation output is reproducible.
8. Compile each node into a typed domain fragment using trusted application code registered for that node type.
9. Assemble fragments at the single Model Output node.
10. Validate the assembled canonical `ModelDefinition` with the existing model-definition parser/validator.
11. Canonicalize the mathematical definition using the existing canonicalization contract (or add one only if the repository has none and the change is explicitly documented).
12. Compute the semantic content hash from the canonical mathematical definition, not from node positions or viewport metadata.
13. Return the definition, hash, and diagnostics. Do not mutate the input graph.

Compilation must be deterministic: the same semantic graph and same capability/schema versions must produce byte-equivalent canonical definition and the same semantic hash.

## 4. Error handling and diagnostics

A diagnostic must have a stable machine-readable code and a displayable message.

```ts
export interface BuilderDiagnostic {
  code: string;
  severity: 'ERROR' | 'WARNING' | 'INFO';
  message: string;
  nodeId?: string;
  edgeId?: string;
  fieldPath?: string;
  relatedNodeIds?: readonly string[];
  documentationKey?: string;
}
```

Required diagnostic groups:

- `GRAPH_SCHEMA_*` — invalid document schema/version/shape;
- `GRAPH_NODE_*` — unknown node, invalid config, unsupported node version;
- `GRAPH_PORT_*` — missing port, wrong direction, wrong data type, connection limit;
- `GRAPH_EDGE_*` — duplicate edge, dangling reference, cycle;
- `GRAPH_REQUIRED_INPUT_*` — missing required input;
- `GRAPH_OUTPUT_*` — missing or duplicate model output;
- `MODEL_SCHEMA_*` — canonical model schema errors;
- `MODEL_SEMANTIC_*` — incompatible game-rule configuration;
- `MODEL_CAPABILITY_*` — active engine lacks required mechanic;
- `MODEL_PROBABILITY_*` — invalid strip, weights, stop selection, or probability source;
- `MODEL_PAYOUT_*` — paytable, stake-basis, payout or rounding error;
- `ANALYSIS_*` — exact analysis unavailable, approximate method limitation, or simulation failure.

Diagnostics must be deterministic in ordering, grouped by severity, and linked to node/field/edge where possible. A compiler failure must never return a partially trusted definition as publishable.

## 5. Validation layers

### 5.1 Graph validation

Validate document integrity, typed ports, node counts, connection cardinality, required inputs, DAG rule, terminal output count, and unsupported nodes.

### 5.2 Model schema validation

Run the current SLOT LAB model-definition schema validator. Do not duplicate its field requirements inside React components.

### 5.3 Semantic validation

Use existing domain validators to check geometry dependencies, symbol roles, reel-strip compatibility, evaluation-mode requirements, paytable completeness, Scatter/Free Spins rules, stake/payout basis, finite bonus behavior, and model/engine compatibility.

### 5.4 Probability validation

Use the current mathematical/probability contract. Validate valid strip lengths and symbol references, supported stop selection, non-negative or otherwise permitted weights, probability normalization where applicable, and all constraints specific to the active probability source.

Do not treat authoring counts/weights as a runtime probability source when the current model uses exact ordered reel strips and uniform stop positions. Compile generated strips to their exact ordered result.

### 5.5 Mathematical analysis

Call the existing mathematical core for exact/theoretical calculations where supported. Call the existing simulation service/worker for Monte Carlo experiments. Do not create separate RTP formulas in the graph compiler or UI.

Every metric must retain its evidence class:

- `TARGET` — user-requested design target;
- `THEORETICAL_EXACT` — exact result from a supported analytical method;
- `THEORETICAL_APPROXIMATION` — approximation with method and limitations;
- `EMPIRICAL` — sampled result with rounds/sample count and uncertainty metadata;
- `UNAVAILABLE` — unsupported or not calculated.

Never present empirical RTP as proof of theoretical RTP. Never display target RTP as achieved RTP.

## 6. Stale result invalidation

Semantic changes invalidate compiled definition, semantic hash, validation, theoretical analysis, and any preview based on the previous semantic revision.

Layout-only changes (node positions, viewport zoom/pan, panel sizes, collapsed state) do not invalidate mathematical analysis or semantic hash. They may update the saved graph-document revision according to existing editor persistence conventions.

A saved revision must distinguish semantic revision from layout revision when the current persistence model supports it. If the existing draft revision is a single counter, a layout edit may advance the storage revision but must not mark math evidence stale when the semantic hash is unchanged.

## 7. Calibration contract

- Calibration is allowed only through an existing approved mathematical calibration function.
- Calibration output must be represented as a new candidate configuration/revision/snapshot.
- It must not mutate an immutable Model Version.
- The original target, pre-calibration values, resulting fixed scale, method, and math-engine version must remain inspectable.
- A calibration run must never adapt payout parameters during a game session, based on the session's balance, history, losses, wins, duration, or any player-specific state.
- If the active engine does not support calibration for the compiled model, report `UNAVAILABLE` with a reason; do not synthesize a formula.

## 8. Runtime and graph execution boundaries

The Model Builder graph is declarative. It is compiled, not interpreted on every spin. The resulting definition is passed to the existing model execution/analysis pipeline. If SLOT LAB already creates an immutable `ModelExecutionPlan`, use that existing compilation step after the canonical model snapshot. Do not make React Flow edges part of the game runtime.

Cycles are forbidden in the authoring graph. Bounded bonus loops (such as Free Spins) are represented by explicit model-rule data consumed by the existing mathematical core.

## 9. Server and browser validation parity

Offline mode uses existing browser-side math/model functions. API mode uses the existing server-side validation and mathematical services where the architecture assigns authority to the server.

Create a shared conformance fixture set containing graph documents, expected canonical definitions, expected semantic hashes where stable, and expected math outputs. Both browser and backend implementations must pass applicable fixtures. If a browser and backend calculation intentionally use different numeric representations, define explicit tolerance and exactness rules in the existing math contract; do not hide differences in UI rounding.

## 10. Performance and cancellation

- Graph schema validation and compilation should be synchronous for normal graph sizes, but must avoid repeated full recompilation on every pointer movement.
- Debounce configuration-driven semantic compilation; do not debounce direct connection validity feedback.
- Heavy exact analysis and Monte Carlo simulation must use the existing Web Worker or API job mechanism.
- Long-running work must support cancellation when the existing worker/job architecture supports it.
- UI must remain responsive during analysis.
