# Page dependency trees

## /builder (Model Builder)
Entry: frontend/src/builder/flow/ModelBuilderPage.tsx
Dependencies:
- frontend/src/ModelBuilder.tsx
- frontend/src/App.tsx
- frontend/src/App.css
- frontend/src/index.css
- frontend/src/play/offline/OfflineContext.tsx
  - frontend/src/play/offline/connectivity.ts
  - frontend/src/play/offline/localEmulator.ts
- frontend/src/api.ts
- frontend/src/builder/StatusRail.tsx
- frontend/src/builder/application/create-model-builder-service.ts
  - frontend/src/builder/application/model-builder-service.ts
- frontend/src/builder/infrastructure/local-draft-store.ts
- frontend/src/builder/infrastructure/offline-model-builder-adapter.ts
- frontend/src/builder/graph/builder-model-from-graph.ts
- frontend/src/builder/graph/graph-document-mapper.ts
  - frontend/src/builder/graph/graph-schema.ts
  - frontend/src/builder/graph/node-registry.ts
- frontend/src/builder/graph/graph-schema.ts
- frontend/src/builder/graph/node-registry.ts
- frontend/src/builder/graph/graph-validator.ts
- frontend/src/builder/formatMetrics.ts
- frontend/src/builder/flow/AnalysisPanel.tsx
- frontend/src/builder/flow/DiagnosticsPanel.tsx
- frontend/src/builder/flow/ModelBuilderToolbar.tsx
- frontend/src/builder/flow/ModelBuilderCanvas.tsx
  - frontend/src/builder/flow/node-types.ts
    - frontend/src/builder/flow/nodes/BuilderNodeView.tsx
- frontend/src/builder/flow/NodeInspector.tsx
  - frontend/src/builder/sections.tsx
    - frontend/src/builder/mapDefinition.ts
    - frontend/src/builder/types.ts
- frontend/src/builder/flow/NodePalette.tsx

Render branch: if no workspace, template grid. Else toolbar + three-column flow-layout + diagnostics + analysis. StatusRail always rendered.

## /play (Emulator)
Entry: frontend/src/play/PlayPage.tsx
Dependencies:
- frontend/src/App.tsx
- frontend/src/App.css
- frontend/src/index.css
- frontend/src/play/play.css
- frontend/src/api.ts
- frontend/src/play/presentation.ts
- frontend/src/play/useSlotStage.ts
  - frontend/src/play/engine/SlotStage.ts
- frontend/src/play/ui/ControlBar.tsx
- frontend/src/play/ui/HudPanel.tsx
  - frontend/src/play/ui/useCountUp.ts
- frontend/src/play/ui/StatsPanels.tsx
- frontend/src/play/offline/OfflineContext.tsx
- frontend/src/play/offline/localEmulator.ts
- frontend/src/play/engine/* (Pixi presentation only)

Render branch: online desktop uses brand+H1, cabinet stage, HUD, circular spin, stats aside. Offline hides brand/H1, compact stage, wide spin, Turbo hidden. No session: play-layout--solo, stats hidden. Session present: HUD/controls/stats shown.

