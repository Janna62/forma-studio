# Forma Studio

**A local design editor for macOS and the browser** · [Русская версия](README.ru.md)

Designed and developed by [Janna62](https://github.com/Janna62) · **AI-Assisted Product Developer & Designer**

I wanted to ask an AI for a first draft and then move a single circle, rewrite a headline or change a color myself. Forma gives both the assistant and the person editing the canvas access to the same editable layers.

![Flux festival homepage with a liquid chrome sculpture, editable type and a selected call to action](docs/Flux.png)

## Three campaigns, one project

| Ridge · Editorial cover | Phase · Workshop poster |
| --- | --- |
| [![Ridge journal cover with layered mountain print and editable typography](docs/Ridge.png)](docs/Ridge.png) | [![Phase poster showing an editable sculpture of 64 ellipses](docs/Phase.png)](docs/Phase.png) |
| Set a headline over a grainy landscape and adjust the typography. | Open **Kinetic sculpture** and change any of its 64 vector ellipses. |

The [showcase](showcase.mjs) includes 102 layers across three artboards. The chrome knot and mountain illustration are original raster images. Type, buttons, dividers and vector contours remain editable.

## Run locally

From the repository root, use Node.js 22 or later. The web editor defaults to Russian for Russian browsers and English otherwise. Switch with **EN / RU** in the top bar. The preference stays on this device.

```sh
node showcase.mjs
node bridge.mjs
```

Open [the local editor](http://127.0.0.1:41837) and choose **Forma / Campaign studies** under **Projects**. Each run creates a new copy. Stop the server with Ctrl+C.

### Export a whole campaign

Choose **Export → Multiple artboards** under **Export range**. Keep **Select all** checked or pick individual banners. Download a ZIP with numbered PNG, JPEG or SVG files, or one PDF with a page per artboard. PNG and JPEG support 1×, 2× and 3×. [See the export panel](docs/Export.png).

### Try an AI tool call without an API key

Run `node demo.mjs` to create [Orbit](docs/Orbit.png). Open **Orbit · Poster**, select **Orbit 12** and set **Fill** to `FFD052`. Only the innermost circle changes.

The [demo](demo.mjs) sends the same `create_forma_design` request a local MCP client can send over standard input. No model subscription or API key is required for this example.

## From prototype to editor

I defined the product, directed the visual design and tested each iteration. ChatGPT and Codex helped turn those decisions into Swift and JavaScript. I used Claude for a separate usability audit.

One finding changed my priorities. At 35% zoom, dragging a corner moved the shape. I paused new features to focus on selection, resizing and keyboard controls. [The regression test](Tests/audit.cjs) exercises the canvas at 35% and 86% zoom in a 1065 × 682 window. [A second test](Tests/scroll.cjs) checks that the layer list stays in place across clicks.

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

The local build records the Node executable path. Rebuild after moving Node. Choose **Editor → Web canvas · English / Русский** for the bilingual editor. The classic native workspace is in Russian. This build is ad hoc signed for development.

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
node Tests/showcase.cjs
```

Browser checks use Google Chrome and temporary project directories. Third-party notices are in [Vendor](Vendor/) and [Fonts](Fonts/LICENSE_FONT). No separate reuse license has been selected for the original project code.
