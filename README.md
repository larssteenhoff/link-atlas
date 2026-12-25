# Link Atlas

An interactive, Git-hosted spatial canvas and sortable database for collecting websites, repositories, shaders, videos, and references.

## Features

- **Drag & drop straight from other sites**: Drag any link from another browser tab/window onto the canvas; it lands at the exact spot where you drop it (zoom & pan compensated).
- **Paste anywhere (`Cmd/Ctrl+V`)**: Paste single URLs, multi-line URL lists, or Markdown `[Title](url)` links directly onto the canvas.
- **Infinite spatial canvas**: Pan (drag background, middle-mouse, Space+drag, or trackpad scroll), zoom centered on your cursor (wheel / pinch, `20%`–`250%`), marquee multi-select, optional `24px` grid snap, undo (`Cmd/Ctrl+Z`), and interactive minimap.
- **List view**: Sortable table with Title, Source, Category, Type, License, Commercial Use status, Stars, Tags, Updated date, and **Locate on Canvas**.
- **Auto-layout into labeled clusters**: Organize cards automatically by **License (MIT / Commercial OK)**, **Category**, **Source**, **Type**, or **Tidy Grid**.
- **Automatic metadata & license detection**:
  - GitHub URLs automatically fetch stars, language, description, topics, and SPDX license (flagging MIT & permissive licenses as Commercial OK, copyleft as Check, and GPL/unlicensed/NC as Restricted).
  - YouTube URLs automatically fetch title and thumbnail via oEmbed.
- **Git-hosted persistence**:
  - Loads `./data/links.json` from this repository and saves edits instantaneously in `localStorage`.
  - Optional direct GitHub Contents API sync inside **Git / Data**: paste a fine-grained Personal Access Token (stored **only** in your browser's `localStorage`, never committed) to pull/push `data/links.json` straight back to `main`, with optional auto-push.
  - Also supports Export/Import/Copy JSON anytime.

## Keyboard Shortcuts

- `Cmd/Ctrl + V`: Paste URL(s) at cursor / viewport center
- `Cmd/Ctrl + Z`: Undo last move / layout / edit / delete
- `F`: Fit all visible cards in view
- `G`: Toggle 24px snap grid
- `Delete` / `Backspace`: Delete selected card(s)
- `Space + Drag`: Pan canvas
- `Escape`: Close inspector/modal or clear selection

## Local Preview

Open `index.html` over any static HTTP server (for example `python3 -m http.server 8080`) or visit the GitHub Pages deployment directly.
