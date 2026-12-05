# Non-technical Model Builder — Design

**Status:** implemented on `develop`  
**Date:** 2026-12-05  
**Audience:** product + engineering

## Problem

The `/builder/` UI exposed JSON and lab jargon (`snapshot`, `analyze`, hashes). Non-technical authors need a visual constructor with plain-language actions only.

## Goals

- No JSON editing in the UI.
- Russian product language: Старт, Проверить, Посчитать шансы, Опубликовать, Играть.
- Sectioned workspace covering Model Builder functional contract sections.
- Declarative paytable/features in `ModelDefinition` (engine reads them; defaults preserve reference behaviour).

## Non-goals (this iteration)

- Asset upload / art pipeline.
- Cluster Pays and other Phase-7 modes.
- Multi-user ACLs.

## Information architecture

Left nav sections: Старт → Название → Поле → Символы → Барабаны → Линии → Выплаты → Бонусы → Масштаб → Проверка → Шансы → Публикация → Играть.

Right status rail: draft/checked/stale/published, unsaved flag.

Primary verbs map to APIs: Save draft, snapshot+validate, analyze, version+publish, open emulator (preview or catalog).

## Data flow

React `BuilderModel` ↔ wire `ModelDefinition` JSON (hidden) ↔ authoring HTTP ↔ mathcore evaluators via `StakeContext.Rules`.

## Visual direction

Existing SLOT LAB dark lab palette (`#12141a` / `#3d9cf0`). Template cards as choice actions; reel/line previews as primary visual anchors. No purple SaaS chrome.
