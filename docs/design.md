# Overload V4 design direction

**Direction B · Industrial**
Design for the moment someone turns up traffic and wants to see what broke. The eye should move from the overloaded node to its queue, then down to the error chart. Keep that path clear in light and dark modes.

This is a design brief. The current app is the baseline. Keep the existing simulation model, commands and keyboard workflows.

## Personal design preferences

- Precise, tactile controls, clear type, quiet surfaces and deliberate spacing. Give the most important numbers room to breathe.
- Build light and dark themes with equal care. No neon, bloom, glowing outlines or luminous trails. Use thin rules, changes in surface tone and restrained shadows for depth.
- Follow [Linear](https://linear.app/) for typography. Its public homepage preloads Inter Variable v4.1. Bundle licensed Inter locally. Use medium weights for controls, semibold for titles and tabular figures for changing metrics. Keep units smaller and aligned to the number.
- Use motion sparingly to explain a change. Keep text steady and the workspace still when idle.

## How to interpret the references

| Reference | Take into Overload |
| --- | --- |
| [Better Stack](https://betterstack.com/) | Put the current state, measured value and incident context close together. Make it easy to scan a monitoring view. |
| Light workflow overview | Faint dotted canvas, narrow tool rail, floating controls, compact nodes and generous space between branches. |
| User Input and Quality Gate close-up | Small solid icon tile, clear title, inset data rows, visible connection ports and a distinct selection outline. |
| Dark visual editor | Separate the library, canvas and inspector through surface contrast. Keep the graph readable with both panels open. |
| Heart health dashboard | Borrow the playful dot-matrix chart and strong numerical hierarchy. Reserve the dot treatment for a single chart. Keep exact readings in Inter. |
| Workflow with Telegram inspector | Open a contextual inspector on the right. Group settings by task and keep the selected node visible. Bring playback controls together near the bottom. |

## Proposed first pass

These details are starting points for visual review.

**Workspace.** Use a compact top bar for project identity, commands, theme, share and demo. Let the library collapse to a rail. Keep the simulation controls directly above telemetry so a traffic adjustment and its effect are visible together. On phones, use a bottom sheet for editing and keep transport controls outside the zoomable graph.

**Nodes.** Align the type icon, name and health symbol across all 14 types. Lead with throughput. Give each type one diagnostic value, such as database queue depth, cache hit rate or healthy targets on a balancer. Reveal deeper settings on selection. Use thin curved routes with small matte directional marks. Keep selection and health independent so a selected failed node still reads as failed.

**Signature detail.** Try a dot-matrix throughput history beside the exact completed rate. Each column represents a real time sample. Keep latency and error trends as fine lines with synchronized hover. Preserve gaps for missing samples. Avoid decorative data and rolling digits.

**Themes.** Start with off-white canvas and white panels in light mode, graphite canvas and charcoal panels in dark mode. Try muted blue for selection, green for healthy, amber for queue pressure and red for drops. Pair state colors with text or symbols. Follow system preference initially and remember an explicit choice. Switching themes must preserve the simulation, viewport and selection.

**Motion.** Use 120–180 ms for control feedback and 200–280 ms for panels. On cache insertion, ease the new node into position and let the rerouted traffic explain the change. Mark a failure once with a short border transition. Respect reduced motion by removing travel and using static direction marks. Never delay a metric update for animation.

## Review before shipping

- Compare the same graph, seed, camera and simulated instant in both themes at 1366×768 and 1440×900. Inspect 1920×1080 and 390×844 too.
- Review normal traffic, overload, cache insertion, API failure and recovery. Can someone identify the bottleneck with motion disabled and without relying on color?
- Check keyboard focus, reduced motion, 4.5:1 contrast for normal text and 3:1 for essential graphical elements. Aim for 44 px touch targets in phone controls.
- Verify that six-digit rates, long names and open panels do not obscure ports or cause layout shifts. Test theme switching during a running demo.

## V4.1 visual details

The dotted background must stay visible in light and dark mode, including focus, replay, gallery previews and exports. Maintain a consistent screen-space dot radius and adapt the spacing to zoom. Match library, inspector and node icons using the same isometric SVG artwork. Distinguish a node's identity from its current health using a separate text label. Keep movement restrained and avoid glow.

The dashboard separates current readings from window peaks. Opening a chart captures its sample window. Switching signal or scrubbing that window must never change the live simulation.

## V4.2 dark workspace and routing

Use ink, slate and cool gray surfaces to separate the dotted canvas, navigation and raised instruments. Keep light mode bright. Give traffic and state colors distinct jobs. In dark mode the utilization meter stays muted until there is a warning or fault.

Connect ports with horizontal and vertical runs joined by rounded elbows. Keep comparable routes aligned. Use one short passing stroke on ordinary links. Advance the current position as load changes. Show a stationary direction cue on pause and with reduced motion. Use a broken line for offline links. Avoid glow and strings of dots that compete with the grid.

## V4.3 incident review

Use the top right of a wide canvas for one live service reading. Keep the location stable as the service changes. Show the symptom, service name and a value where useful. The action opens the existing inspector. Hide the shortcut while editing, in focus mode and on narrow canvases.

Give the replay five time-based segments. Use the free toolbar slot on phones and retain the transport caption at all sizes. Test at 844 × 390 as well as portrait. Keep playback and temporary load controls outside persisted graph edits.

## V4.4 neutral surfaces and touch editing

Use a neutral #101010 canvas, #171717 panels and #222222 nodes in dark mode. Use #f8f8f8 and white in light mode. Reserve blue for selections, active traffic and actions. The canvas grid has a 17 px pitch at 100% zoom and a soft edge out to 1.05 px. Keep the pitch between 12.75 and 25.5 px as the camera moves. Previews and exports use the same neutral backgrounds.

At phone widths, keep navigation to one row. Give Add, Connect and Edit persistent labels. Leave the bottom center clear for the database. Verify that Fit receives a tap and the selected node matches the inspector after adding a component. Test the Dashboard and Timeline sheets with touch emulation and on physical devices when available.

## Guided learning

First visits leave the live system usable. Offer Build, First lesson and Challenge beside the canvas. A dismissed prompt stays dismissed. Keep lessons accessible from Learn and Blank. Use the same component illustrations, dot grid, terminology and reading order as the editor.

Explain each component with one action, ask for a prediction, then show observed results. The lesson worker uses an isolated engine and samples three consecutive six-second intervals. Closing a lesson must preserve the editor. Confirm before replacing an existing architecture with the lesson design.

Place challenge guidance beside the transport to keep nodes and ports clear. Offer optional directional help after two hints. Interview mode omits it. Test both possible predictions, navigation by keyboard, the completed design in the editor and the grading workflow at 320 px.

### Component gestures

Click or tap a component to open settings. Right-click or hold for half a second to show Edit and Delete for that component alone. Show its name and icon above the actions so the target stays clear on a crowded canvas. Use a bottom sheet for touch and keep the mouse menu inside the viewport. Moving a component, wiring a port and pressing an inline control must never start a menu action. Releasing the original press must never activate a button.
