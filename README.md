# Cadence

**Map, document, and improve how your business runs on an interactive isometric 3D canvas.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![CI](https://github.com/kilwizac/cadence/actions/workflows/ci.yml/badge.svg)](https://github.com/kilwizac/cadence/actions/workflows/ci.yml)

Cadence is a local-first desktop app for turning tribal knowledge into a living operational map. Place each department or business area (Shipping & Receiving, Engineering, Production, Quality, Sales…) on an isometric site model, connect handoffs between them, build out processes and branching workflows, write or attach SOPs, track team training, and surface what needs attention next — all stored privately on your machine.

![Four areas on a print shop's map, with approved SOP coverage ranging from no processes to 2/2 covered](docs/screenshots/map-coverage.png)

---

## Features

### Isometric 3D Site Map & Handoffs
- **Build your operational layout:** Place any of nine area types on an [18×18 site board](docs/screenshots/map-overview.png), then drag lots to reorganize. A 2×2 outline previews each drop; if it is blocked, the map names the overlapping area or marks the site boundary.
- **Equipment grows with your work:** Each process you add populates equipment props on that area's lot, giving you an at-a-glance sense of where work is concentrated.
- **Explore from every angle:** Frame your areas or the full site grid. The frame stays fitted when you rotate the map, resize the window, or open an area. Pan or zoom to take manual control. Choosing a spot for another area shows the full grid; canceling restores your previous view.
- **Read a crowded site:** Area labels move apart and take priority over handoff labels. When there isn't room for every label, zoom in or use **Area list**. Select an area to prioritize its label and see its handoffs in **Flows**.
- **Place and move lots without 3D:** In **Area list**, choose the first open 2×2 lot or enter its top-left address, such as `B04`. Select an existing area and use **Move to address** to relocate it. The list works by keyboard and opens automatically if the 3D map cannot load.
- **See approved SOP coverage:** Turn on **Approved SOP coverage** on the map or in the area list. A label of `2/3 covered` means two of that area's three processes link to at least one approved SOP. Areas without processes say **No processes**.
- **Map handoffs between areas:** Connect areas with labeled directional routes. Select an area for adjacent handoffs, or open its **Flows** tab and trace **Upstream** or **Downstream**. The same handoffs appear as a list so you can follow a branch without using the 3D view.

### Processes, RACI & Editable Flow Diagrams
- **Track maturity:** Move every process from `Not mapped` → `Mapped` → `Documented` → `Optimized`, assign an owner, and define Responsible, Accountable, Consulted, and Informed (RACI) roles.
- **Capture step details:** Record step types (`Action`, `Decision`, `Handoff`, `Wait`), responsible roles, systems/tools, and estimated durations. Press Return to add steps in succession. Switching tabs within an area keeps the open process and its unfinished step and note inputs.
- **Visual workflow editor:** Open any process as a flow diagram to connect steps and branch decision outcomes. Search **Jump to step** by number or text to center a step at readable size, or use **Fit flow** to see the whole process.
- **Check a workflow before sharing it:** Open **Route check** to find a decision without outcomes, a branch or jump with an invalid destination, or a step unreachable from step 1. Select a finding to open that step and repair its connections.

![Area panel showing processes, owner, and RACI assignments](docs/screenshots/area-panel.png)

![Editable process flow diagram with decision branches](docs/screenshots/process-flow.png)

### SOPs, Revisions & Exports
- **Write or attach:** Start from the SOP template in the rich-text editor or drop existing PDFs, Word files, spreadsheets, and images into the SOP library. Cadence keeps its own copy, so moving the original doesn't break the link. If one file in a drop can't be read, the others still import.
- **Find an area's SOPs:** Search by title or original filename and filter by approval status. Approved entries show their revision before you open them.
- **Revise without losing training or links:** Approval locks the title, instructions, and attached file. Choose **Move to draft** to edit an approved SOP. For a file SOP in draft or review, **Replace file** keeps its process links and training records. Recording a review doesn't change the revision; approving a new revision marks earlier training outdated.
- **Shareable exports:** Export an individual SOP as **PDF** or **Word (`.docx`)**. Under **Workspace actions → Export manual**, the Operations Manual PDF prints each decision outcome, jump, and stopping point from the diagram. Its appendix lists only open improvement notes, with their assignee and due date when set.

### People Directory & SOP Training Matrix
- Maintain a directory of team members, roles, and area memberships. Choose **Responsibilities** beside a person to see the processes they own or have a RACI role in, across areas. Select a process to open it directly.
- Track who is **Current**, **Outdated**, or **Missing** training. Select **Record** in a missing or outdated cell to confirm the person and approved revision together.
- Choose **View training** beside a person's name to go directly to their row, or filter the matrix by person and the area that owns the SOP.
- Choose **Export CSV** for one row per person and approved SOP in the current filters. The register includes the approved revision, training status, recorded revision and date, and stable IDs to distinguish people, SOPs, or areas with the same name. Drafts and SOPs in review are excluded.

![People directory and SOP training matrix](docs/screenshots/people-training.png)

### Insights, Notes & Instant Search
- **[Insights dashboard](docs/screenshots/insights.png):** See process status by area, approved SOP coverage, open notes by kind (`Improvement`, `Come back to`, `Issue`, `Question`) and age, mapped handoffs, and upcoming or overdue SOP reviews.
- **Close documentation gaps:** Open a coverage gap to go to the exact process. Link an existing SOP or choose **Write an SOP** to start a draft already linked to that process. The gap closes when a linked SOP is approved.
- **Assign and triage follow-ups:** In an area's **Notes** tab, edit an existing note, assign a person, or set a due date without losing its process link. In **Follow-ups**, combine an assignee (or **Unassigned**) with **Overdue**, **Due today**, **Upcoming**, or **No due date**. Resolve a note there or select it to open the original.
- **Spotlight search (`⌘K` on macOS, `Ctrl+K` on Windows and Linux):** Find an area or process by name or lot address, or open an SOP or open note. Search for step text to see the area, process, and step number, then choose a match to edit that exact step. Choosing a note scrolls it into view, even if the Notes tab was showing resolved items.

![Follow-ups for Harbor Works showing assignees, overdue items, and notes due today across three areas](docs/screenshots/follow-ups.png)

### Local-First Data & Safe Backups
- Everything autosaves locally — no accounts, subscriptions, or cloud sync required.
- On macOS, data lives in `~/Library/Application Support/Cadence/` (`workspace.json` + `attachments/`).
- Cadence keeps the 14 most recent automatic daily `.cadence` backups. You can also save a backup from **Workspace actions**.
- Choose **Restore** to compare the current and archived workspace names and their area, process, SOP, and people counts before changing anything. The preview also shows how many attachment files are in the archive. Confirming saves a safety copy of the current workspace before replacing it; canceling leaves it alone.

---

## Getting Started

### Prerequisites
- [Bun](https://bun.sh/)
- [Node.js 24](https://nodejs.org/)
- On macOS, Xcode Command Line Tools (`xcode-select --install`) are required for generating app icons or packaging distributables.

### Run from source

```sh
git clone https://github.com/kilwizac/cadence.git
cd cadence
bun install
bun run dev      # Vite + Electron with hot reload
```

To run a production build locally:

```sh
bun run start
```

---

## Development, Testing & Packaging

| Command | Description |
| --- | --- |
| `bun run dev` | Start Vite and Electron with hot reload |
| `bun run start` | Run a production build and launch the app |
| `bun run typecheck` | Type-check the renderer, main process, and shared code |
| `bun run test` | Run unit tests |
| `bun run smoke` | Build and exercise the app in a hidden offscreen window (uses a temp workspace) |
| `xvfb-run -a bun run smoke --software-gl` | Run the same test on Linux without a display or hardware GPU |
| `bun run build` | Type-check and bundle the renderer, main process, and preload script |
| `bun run notices` | Regenerate `THIRD_PARTY_NOTICES.txt` after changing runtime dependencies |
| `bun run icon:mac` | Regenerate `build/icon.png` and `build/icon.icns` |
| `bun run package:mac` | Build macOS `arm64` and `x64` DMGs and ZIPs under `release/` |

### Building macOS releases

Pushes and pull requests to `main` run typecheck, unit tests, a production build, and a sandboxed Electron smoke test in [GitHub Actions](.github/workflows/ci.yml). The smoke test uses a temporary workspace and software rendering on Linux; it doesn't change the installed app's graphics settings. To build downloadable macOS packages in CI, trigger the **Cadence CI** workflow manually from `main` and download the **Cadence-macOS** artifact.

Code signing and notarization are optional:
- Set `CSC_LINK` and `CSC_KEY_PASSWORD` to sign with a Developer ID Application certificate.
- Set `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, and `APPLE_TEAM_ID` to notarize signed builds.
- For an unsigned local build, run `CSC_IDENTITY_AUTO_DISCOVERY=false bun run package:mac`. Note that macOS Gatekeeper may block unsigned or unnotarized downloads distributed to other users.

---

## Architecture & 3D Assets

- `electron/` — Electron main process (local storage, `.cadence` backups, PDF/DOCX/CSV exports, `app://` protocol handler) and sandboxed preload bridge.
- `src/renderer/` — React 19 + Mantine 9 UI built with Vite; `src/renderer/map/` renders the orthographic isometric 3D scene with React Three Fiber.
- `src/shared/` — Domain types and IPC bridge contracts shared between main and renderer processes.

### 3D models

Bundled 3D models live in `src/renderer/public/models/` and are curated from [Kenney](https://kenney.nl/)'s Factory Kit, City Kit (Industrial), City Kit (Commercial), and Car Kit under Creative Commons CC0. See [`src/renderer/public/models/ASSET_MANIFEST.md`](src/renderer/public/models/ASSET_MANIFEST.md) for source links, license provenance, and SHA-256 checksums, and [`src/renderer/public/models/LICENSE-kenney.txt`](src/renderer/public/models/LICENSE-kenney.txt) for the original Kenney notice.

`src/renderer/map/assets.ts` maps each area type to its main building and process props; swap a model by placing a `.glb` in the matching folder and updating its ID there.

---

## License

Cadence is released under the [MIT License](LICENSE).

Third-party dependency notices are recorded in [`THIRD_PARTY_NOTICES.txt`](THIRD_PARTY_NOTICES.txt), and packaged macOS builds include the project license, generated dependency notices, Electron's license, Chromium's notices, and the bundled 3D asset notices.
