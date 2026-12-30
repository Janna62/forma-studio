# Forma Studio

**A local design editor for macOS and the browser** · [Русская версия](README.ru.md)

Designed and developed by [Janna62](https://github.com/Janna62) · **AI-Assisted Product Developer & Designer**

I wanted to ask an AI for a first draft and then move a single circle, rewrite a headline or change a color myself. Forma gives both the assistant and the person editing the canvas access to the same editable layers.

![Orbit poster in Forma Studio with an individual circle selected, a layer list and fill controls](docs/Orbit.png)

## Try the poster

From the repository root, use Node.js 22 or later. The local editor uses bundled dependencies. Its interface is in Russian.

```sh
node demo.mjs
node bridge.mjs
```

Open [the local editor](http://127.0.0.1:41837) and choose **Orbit · Poster** under **Проекты**. Select **Orbit 12** and change the HEX value under **Заливка** to `FFD052`. Only the innermost circle changes. Each run of the demo creates a separate project. Stop the server with Ctrl+C.

The [demo](demo.mjs) sends the same `create_forma_design` request a local MCP client can send over standard input. No model subscription or API key is required for this example.

## From prototype to editor

I defined the product, directed the visual design and tested each iteration. ChatGPT and Codex helped turn those decisions into Swift and JavaScript. I used Claude for a separate usability audit.

One finding changed my priorities. At 35% zoom, dragging a corner moved the shape. I paused new features to focus on selection, resizing and keyboard controls. [The regression test](Tests/audit.cjs) exercises the canvas at 35% and 86% zoom in a 1065 × 682 window. [A second test](Tests/scroll.cjs) checks that the layer list stays in place across clicks.

| Review a composition | Build a presentation |
| --- | --- |
| ![Contrast check highlighting hard-to-read text](docs/Review.png) | ![Presentation editor showing a poster slide](docs/Deck-preview.png) |
| Inspect contrast and alignment before export. | Reuse a visual identity across slides and export a deck. |

## Explore the code

- [SwiftUI workspace](Studio.swift) and [embedded web canvas](CanvasWorkspace.swift) share local projects with the [Node.js bridge](bridge.mjs).
- [Canvas tools](Web/canvas-tools.js) handle selection, resizing, rotation and shortcuts. [Vector tools](Web/vectors.js) support Bézier paths and shape operations.
- [Design review](Web/review.js) flags layout issues. [Prototype and export tools](Web/site.js) link screens and export artwork.
- [Figma Bridge](FigmaBridge/README.txt) exchanges editable layers via a development plugin and `.forma.json`. Complex effects can differ. Native `.fig` files are unsupported.

## Build for Mac

Install Xcode command line tools and Node.js. Stop any separately running Forma server before launching the app.

```sh
bash build.sh
open "Forma Studio.app"
```

The local build records the Node executable path. Rebuild after moving Node. Choose **Расширенный холст** in a project for the web canvas. This build is ad hoc signed for development.

## Data and integrations

Projects default to `~/Library/Application Support/Forma Studio/Projects`. The local server listens on 127.0.0.1. Keep it local. An MCP client can launch `node` with the absolute path to `bridge.mjs` and `--stdio`. Only connect trusted clients, as they can access local design data. The optional Mac model integration uses your chosen endpoint. Review what you send before using remote models.

This portfolio edition excludes my hosted workspace, account connections, cloud sync and invitations. It includes no personal designs or credentials.

## Checks

```sh
"Forma Studio.app/Contents/MacOS/Forma" --test
npm install --no-save --package-lock=false playwright
node Tests/audit.cjs
node Tests/audit-more.cjs
node Tests/scroll.cjs
```

Browser checks use Google Chrome and temporary project directories. Third-party notices are in [Vendor](Vendor/) and [Fonts](Fonts/LICENSE_FONT). No separate reuse license has been selected for the original project code.
