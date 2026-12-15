---
name: likec4-quarterly-integrate
description: Integrate native LikeC4 quarterly diffs and cumulative JSON snapshots into a populated repository. Use when migrating from quarterly branches, full model copies or an existing LikeC4 Pages site while preserving the host's current model and CI conventions.
---

# Integrate a cumulative LikeC4 roadmap

Find the reference root two levels above the **resolved** skill directory or use the user's supplied quarterly checkout. Verify `scripts/generate-snapshots.mjs` exists. Read its README and the target's instructions. Inspect local edits, project roots, views, package manager, generated paths and existing CI rules first.

## Keep the existing model authoritative

Identify one self-contained LikeC4 project directory. Keep the project name, stable element IDs and existing view IDs. The viewer requires at least one common element view. If the host lacks `index`, adapt the route fallback and snapshot check to a shared ID. For a brand new project use the [new project workflow](../likec4-quarterly-new/SKILL.md).

For a separate viewer, choose a free subdirectory such as `tools/roadmap`. Resolve absolute paths for the reference checkout, viewer and project. The baseline must be self-contained and separate from the viewer. When the model shares a root with unrelated application files, stage only its LikeC4 inputs and configuration in a generated directory before building.

```sh
node "$REFERENCE/scripts/scaffold-roadmap.mjs" existing "$VIEWER"
cd "$VIEWER"
npm ci
export LIKEC4_CURRENT="$MODEL_DIRECTORY"
```

The helper creates a viewer, builder and empty quarterly folders. It excludes the example model and pipeline. For an existing viewer, merge the needed differences in place. Preserve unrelated edits, host build scripts and package conventions.

## Migrate and verify

1. Map milestones in `architecture/roadmap.json` with Current first. Treat existing quarterly exports as references. Compare each consecutive pair and author one native `diff` per deliverable in the target quarter. Use unique names and ordered filenames. Additions can reference earlier staged changes. Remove and re-add a connection to change its label. Review unsupported attribute changes, including free-text descriptions, with the model owner. Keep the original sources intact. If there are no planned changes, leave quarters empty.
2. Run `npm test` and `npm run build:pages` with `LIKEC4_CURRENT` set. Check the host model is unchanged. For a migration, compare generated snapshots against the old exports with the reference comparison engine and explain any differences. Test dependency order using a temporary model if no changes were supplied.
3. Preserve the existing homepage unless the user requests otherwise. Copy the entire built `pages/` into a free path such as `compare/` after the host build and link from the site. The app resolves all URLs relative to that directory. Set the same baseline variable and build in each relevant CI job. Use the existing MR prefix once around the complete site. Check access for the entire model and future plans.
4. Serve the combined output locally. Test a direct hash link, previous and cumulative baselines, reverse direction and source JSON. Confirm existing builds still pass. Report changed paths, actual and simulated initiatives, checks, limitations and deployment status. Keep external publication within the user's request.
