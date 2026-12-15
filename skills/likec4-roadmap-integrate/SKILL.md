---
name: likec4-roadmap-integrate
description: Add the LikeC4 roadmap comparison viewer to a populated repository with existing models or GitLab Pages jobs. Reuse its project, stable views and MR exports, preserve its site and test comparisons with local snapshots.
---

# Integrate a LikeC4 roadmap

Find the reference root two levels above the **resolved** skill directory, or use the user's reference checkout if installed separately. Verify it contains `scripts/scaffold-roadmap.mjs`, `src/compare.js` and `public/branches.json`. Read the reference README and target repository instructions. Keep the checkout paths distinct.

## Map the host project

- Inspect local edits, package manager, LikeC4 version, project roots, shared element view IDs, site paths and CI publish directories. Identify which checkout produces each preview. Reuse existing viewer code, export jobs and mappings where possible. Preserve unrelated files, diagram URLs and CI rules.
- Use one project per export. Keep the same project and element IDs. If several projects are plausible, resolve which one to use before wiring exports. Dynamic and deployment views are unsupported. If no model exists, create a scoped one using the requested domain or use the [new project workflow](../likec4-roadmap-new/SKILL.md) in a free subdirectory.

## Add the viewer

Set `REFERENCE` to the reference checkout and `VIEWER` to a free directory inside the target, such as `tools/architecture-viewer`. For an isolated viewer run

```sh
node "$REFERENCE/scripts/scaffold-roadmap.mjs" existing "$VIEWER"
cd "$VIEWER"
npm ci
```

The helper copies the UI and a separate npm package. The host owns its model files, dependencies and CI. If a viewer already exists, compare with the reference and merge only the needed changes. Follow host package conventions when embedding directly. Check compatibility between the host export and viewer's LikeC4 version.

1. Edit the viewer's `public/branches.json`. Start with `{"label":"Current","mr":null}`, then list labels with distinct positive project MR IIDs. Each row defaults to the previous baseline. Keep sample IDs confined to a clearly identified demo when real mappings are unknown. Avoid automatic MR discovery.
2. Inspect exports for common element views. If `index` is absent, adapt the default route and preview alias in `src/branches.js` to a shared ID. Keep the selected view when switching revisions. Derive colors from the diff.
3. Preserve the existing site entry point unless the user requests a new root. For example, build with `npm run build` and copy the **contents** of the viewer's `dist/` into the host's `compare/` publish subdirectory after its build. Add a link from the site. For this one-level mount, use `import.meta.env.MODE === 'pages' ? '../' + branch.path : branch.path` in a shared URL helper in `src/app.jsx` for both the JSON fetch and source link. Keep `branches.json` relative to the viewer. At site root the default paths work.
4. In both existing default and MR jobs, run the equivalent of `npx likec4 export json --skip-layout -o "$PUBLISH_DIR/model.json"` from the chosen model root after the host build. Use each checkout's own model. Reuse the existing MR prefix so `mr-<IID>/model.json` is relative to the main site. Keep the preview browsable. Merge only relevant parts of `gitlab-pages.example.yml`. Ensure the complete exported model is appropriate for the site's audience.

## Prove it locally

- Stage real exports in the viewer's ignored `.mock-pages/`. Copy `public/branches.json` and `public/layers.svg` there. Place Current at `.mock-pages/model.json` and each revision at `.mock-pages/mr-<IID>/model.json`. For unavailable snapshots, make clearly labeled synthetic changes in temporary copies of the host model. Keep original sources intact.
- Run `npm test` in the isolated viewer to exercise shared views and layouts. Use `npm start` to inspect the dropdown, previous and cumulative baselines, details and removed items in **Changes** and **Target**. Verify a missing export shows an error while the selector remains usable.
- Run host checks and build both parts locally. Serve the combined output from the intended parent directory with sample MR paths. Test a direct comparison URL and raw JSON link at the intended mount. Confirm that production output excludes local fixtures. Review the diff for accidental replacements.
- Report paths, supported views, real and simulated mappings, checks performed and deployment status. Keep external publication within the user's request.
