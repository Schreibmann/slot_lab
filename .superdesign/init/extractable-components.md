# Extractable components

SLOT LAB has no shared layout React component. Headers are inlined in each page. Extract layout copies only if needed for Superdesign drafts; otherwise pass page source as context.

## BuilderHeader
- Source: `frontend/src/builder/flow/ModelBuilderPage.tsx`
- Category: layout
- Description: Builder page header with brand, title, lab key or offline note, and nav
- Extractable props: activeItem (string, default: "builder"), showToken (boolean, default: true), offline (boolean, default: false)
- Hardcoded: SLOT LAB, Конструктор модели, lead copy, nav labels, all CSS classes

## PlayHeader
- Source: `frontend/src/play/PlayPage.tsx`
- Category: layout
- Description: Play page header with brand, title, model select, start, optional token, nav
- Extractable props: activeItem (string, default: "play"), offline (boolean, default: false), sessionOpen (boolean, default: false)
- Hardcoded: Эмулятор, nav labels, Math Lab link, all CSS classes

## HudPanel
- Source: `frontend/src/play/ui/HudPanel.tsx`
- Category: basic
- Description: Three-cell balance/stake/win HUD
- Extractable props: showPreviewBadge (boolean, default: false)
- Hardcoded: labels Баланс/Ставка/Выигрыш, VC suffix, CSS classes

## ControlBar
- Source: `frontend/src/play/ui/ControlBar.tsx`
- Category: basic
- Description: Auto / Spin / Turbo controls
- Extractable props: compact (boolean, default: false), spinning (boolean, default: false), auto (boolean, default: false), turbo (boolean, default: false)
- Hardcoded: Крутить/Стоп, Авто, Турбо, SVG spin/stop icons

## StatsPanels
- Source: `frontend/src/play/ui/StatsPanels.tsx`
- Category: basic
- Description: Session stats, history, round details, ledger
- Extractable props: statsVisible (boolean, default: true)
- Hardcoded: section titles, CSS classes

Skip extracting Button/Input/Card: they are native HTML, not reusable React primitives.
