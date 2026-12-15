---
name: likec4-quarterly-new
description: Create a new LikeC4 roadmap repository using a Current model, quarterly native diff files, cumulative build-time snapshots and a GitLab Pages comparison viewer. Use when starting an empty project with a single shared branch.
---

# Start a cumulative LikeC4 roadmap

Resolve the reference directory two levels above this skill's **real** directory (follow symlinks). If installed separately, use the user's accessible checkout of the quarterly feature. Verify that `scripts/generate-snapshots.mjs` and `architecture/roadmap.json` exist and read the reference README. Inspect the target's instructions. For a populated project, use the [integration workflow](../likec4-quarterly-integrate/SKILL.md).

## Scaffold and customize

Set `REFERENCE` and `TARGET` to distinct absolute paths. The helper accepts an empty directory or a checkout containing only `.git`.

```sh
node "$REFERENCE/scripts/scaffold-roadmap.mjs" new "$TARGET"
cd "$TARGET"
npm ci
```

- Initialize Git when creating a repository outside any existing checkout. Keep remote creation, pushes and deployments within the user's request.
- Put the complete LikeC4 project in `architecture/current/`. Keep the project name, element IDs and view IDs stable. Include a shared `index` element view. Update the sample data, tests, SVG and README when a different domain is requested.
- List Current first in `architecture/roadmap.json`, then the user's milestones. Each ID names a folder. Use a tracked `.gitkeep` for an empty quarter. Adjust preview scripts if changing IDs.
- Write one named native diff per directly contained `.c4` file. Use distinct IDs and sortable prefixes such as `10-` and `20-` for dependencies within a quarter. Each change sees earlier results. Keep one file per independently deliverable change. See the reference Q1–Q4 files for adding, retiring and rerouting services. For mutable properties, prefer supported metadata edits. Do not invent `diff ... extends` or override an existing description with `extend`.
- The generator runs `diff apply` only on a scratch copy. Preserve that boundary. Keep the default and MR pipelines building the same complete website. Review the project's Pages access and preview support before enabling publication.

## Verify

Run `npm test` and `npm run build:pages`. Verify one complete model per milestone under `pages/`, a matching manifest, and no source edits from generation. Use `npm start` to test a direct link, the previous quarter default, a cumulative comparison, swap, Target mode and a second view. After changes, rebuild from Current to catch broken later dependencies. Report source and site paths, how to preview, model assumptions and deployment status.
