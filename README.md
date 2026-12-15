# LikeC4 architecture roadmap

Compare the same LikeC4 view across a fixed set of GitLab Pages previews. The viewer reads [public/branches.json](public/branches.json) and fetches the two selected exports over HTTP. It needs no GitLab API token or MR discovery service.

[![Quarterly mappings, GitLab Pages JSON exports and the Q1 Card payments comparison](docs/workflow.svg)](docs/workflow.svg)

## Reuse the pattern with an AI agent

Keep this reference checkout accessible while working in the destination. Choose a skill by the state of the destination.

| Destination | Skill | Example prompt |
| --- | --- | --- |
| New or empty repository | [likec4-roadmap-new](skills/likec4-roadmap-new/SKILL.md) | Use `$likec4-roadmap-new` to create a roadmap in this empty checkout. Map Q1 2027 to MR 103 and run the local demo. |
| Existing project | [likec4-roadmap-integrate](skills/likec4-roadmap-integrate/SKILL.md) | Use `$likec4-roadmap-integrate` to add comparisons under `compare/`. Preserve the current Pages site, model IDs and CI jobs. Use MR 103 for Q1 and test with local exports. |

To use either skill without installing it, give the agent the absolute path to its `SKILL.md` and the destination. For cross-repository Codex discovery on macOS or Linux, run this once from the reference checkout, then start a new session in the destination.

```sh
skills_dir="${CODEX_HOME:-$HOME/.codex}/skills"
mkdir -p "$skills_dir"
for name in likec4-roadmap-new likec4-roadmap-integrate; do
  if [ ! -e "$skills_dir/$name" ] && [ ! -L "$skills_dir/$name" ]; then
    ln -s "$PWD/skills/$name" "$skills_dir/$name"
  fi
done
```

These links follow the source checkout. Update them if you move it. Both skills use [scripts/scaffold-roadmap.mjs](scripts/scaffold-roadmap.mjs) to copy a fixed list of source files into a free directory. The existing-project helper creates an isolated UI package. The agent then adapts the host's exports, site links and CI to its existing structure. [scripts/check-snapshots.mjs](scripts/check-snapshots.mjs) checks shared element views and renders both layouts from local JSON without depending on sample component names.

## Run the local demo

Use Node.js 24 and npm. On a fresh checkout, run

```sh
npm ci
npm start
```

Open the URL printed by Vite, usually [localhost on port 5173](http://127.0.0.1:5173/). The demo opens **Current → Q1 2027**. Payments appears in green, Checkout in amber and its retired direct connection to Bank in dashed red.

1. Pick **System overview**, **Card payments** or **Receipt delivery** in the view dropdown.
2. Pick a target quarter. The viewer keeps the view ID and initially compares the quarter with the preceding row in the manifest. Choose another earlier baseline to see cumulative changes.
3. **Changes** shows additions in green, edits in amber, removals in red and unchanged items in gray. **Target** hides removed components and connections on the diagram. The summary still lists every change.
4. Select a diagram item or expand a summary row to inspect it. Use **Copy link** to share the view, baseline and target. The JSON link at the bottom of the panel opens the selected export.

Try **Q2 → Q3** on **Card payments**, then switch to **Receipt delivery**. Only the second view gains the receipt worker.

## Configure the snapshots

The manifest is ordered. Keep the current revision first with `"mr": null`. Each later row has a label and a unique positive GitLab MR number (the project IID). For example, `{ "label": "Q1 2027", "mr": 103 }` selects the export at `mr-103/model.json` relative to the viewer.

| Label | MR | Local source | HTTP endpoint |
| --- | --- | --- | --- |
| Current | main | [model.c4](model.c4) | `/model.json` |
| Q1 2027 | !103 | [mock/mr-103.c4](mock/mr-103.c4) | `/mr-103/model.json` |
| Q2 2027 | !104 | [mock/mr-104.c4](mock/mr-104.c4) | `/mr-104/model.json` |
| Q3 2027 | !105 | [mock/mr-105.c4](mock/mr-105.c4) | `/mr-105/model.json` |
| Q4 2027 | !106 | [mock/mr-106.c4](mock/mr-106.c4) | `/mr-106/model.json` |

MRs !104 through !106 are examples. For a local mapping change, rename the matching file in `mock/` too. Each file is a complete model snapshot, so when adding a quarter you can copy the preceding model and edit it. The order supplies the default comparison baseline. It does not create Git branches or enforce their ancestry.

[scripts/mock-pages.js](scripts/mock-pages.js) validates and exports each snapshot in an isolated workspace with shared [specification.c4](specification.c4) and [views.c4](views.c4). It writes real LikeC4 JSON files to the ignored `.mock-pages/` directory. Only the hosting paths are simulated. A local visit to `/mr-103/` opens that quarter in the comparison viewer.

After editing a model or the manifest, run `npm run mock` and reload the browser, or restart `npm start`. The viewer caches each downloaded model until reload.

| Command | Result |
| --- | --- |
| `npm run validate` | Validate the main project |
| `npm test` | Regenerate all fixtures and test the demo comparisons and layouts |
| `npm run build && npm run preview` | Serve the complete static demo from `dist/` |
| `npm run build:pages` | Build the root viewer and only the current export in `pages/` |
| `npm run export` | Write this checkout's model to `pages/model.json` |

## Use existing GitLab Pages previews

1. Set the real MR numbers in [public/branches.json](public/branches.json). Build the default branch with `npm run build:pages` and publish `pages/` at the site root. This build opens **Current** and excludes all mock previews.
2. Keep each MR's existing LikeC4 build. After that build, export its own model into the same directory as its published `index.html`. For an output directory named `pages`, run

   ```sh
   npx likec4 export json --skip-layout -o pages/model.json
   ```

3. Publish the entire MR output under the existing `mr-$CI_MERGE_REQUEST_IID` path. For !103, the root viewer should be able to read both `https://example.com/model.json` and `https://example.com/mr-103/model.json`. To open that comparison directly, use `https://example.com/#/view/index/?to=mr-103&from=main`.

[gitlab-pages.example.yml](gitlab-pages.example.yml) illustrates both jobs in a single rules-based example. Adapt it to your pipeline if needed. It is inactive by default. Keep the exports accessible to the same audience as the viewer. Each JSON file contains the full exported model, including data outside the selected view. When a preview disappears, update its mapping or republish the snapshot at its expected path. The viewer reports unavailable exports and keeps the version selector accessible.

## How the comparison works

Use stable project, element and view IDs across branches. [src/compare.js](src/compare.js) compares visible components by ID and connections by their directed endpoints and properties. It compares descriptions, technologies, labels, tags, styles and underlying model data, ignoring generated relationship IDs, ordering of tags and layout coordinates. Identical parallel connections are paired first. Multiple edits between the same endpoints can be ambiguous. Changing a component ID or redirecting a connection produces a removal and an addition.

The viewer supports shared LikeC4 **element views**. Dynamic and deployment views are outside this demo. A change describes the selected view, so changing a view filter can add or remove a component there even if the component still exists elsewhere. LikeC4 computes a fresh layout for the overlay. The source files contain no manual change colors.
