---
name: likec4-roadmap-new
description: Bootstrap an empty repository from the LikeC4 roadmap reference with fixed quarterly GitLab MR mappings, real JSON exports, local preview paths and a color-coded comparison viewer. Use for a fresh project or standalone demo.
---

# Start a LikeC4 roadmap

The reference checkout is two levels above the **resolved** skill directory. When installed separately, use the user's reference checkout. Verify it contains `scripts/scaffold-roadmap.mjs`, `src/compare.js` and `public/branches.json`. Read its README for the preview contract. Resolve the destination separately.

## Create the project

1. Inspect the target and repository instructions. For a populated project, use the [existing repository workflow](../likec4-roadmap-integrate/SKILL.md). An empty checkout containing only `.git` is fine.
2. With `REFERENCE` and `TARGET` set to the absolute reference and destination paths, run

   ```sh
   node "$REFERENCE/scripts/scaffold-roadmap.mjs" new "$TARGET"
   cd "$TARGET"
   npm ci
   ```

   This copies the viewer, models, scripts, tests and docs. It refuses collisions. Initialize Git if creating a repository outside an existing checkout. Keep remotes, pushes and deployment within the scope of the request.
3. Use the user's ordered milestones and project MR numbers in `public/branches.json`. Keep Current first with `mr: null`. Each later row needs a distinct positive MR number. Rename each `mock/mr-<number>.c4` accordingly. Without a supplied mapping, keep the example quarters and identify the sample IDs. The preceding row determines the default baseline independently of Git ancestry.
4. For a custom domain, replace the checkout example in `likec4.config.json`, `specification.c4`, `model.c4`, `views.c4` and the mock models. Build each complete snapshot from the preceding one. Preserve unchanged element IDs, the project ID and shared element view IDs, including the landing view `index`. Express changes in the model. The viewer computes the colors. Adapt example-specific tests, documentation and the SVG to any new domain or mapping.

## Verify the result

- Run `npm run validate`, `npm test`, `npm run build`, `node scripts/check-snapshots.mjs dist` and `npm run build:pages`. Check that `pages/` contains the current export and manifest and no mock MR directories. The static demo goes in `dist/`.
- Serve the demo with `npm run preview`. Check a fixed view across two quarters, a cumulative comparison and the **Target** toggle. For the checkout example, Current → Q1 shows Payments added, Checkout modified and Checkout → Bank removed. Q2 → Q3 shows no changes in Card payments.
- If Pages configuration is requested, adapt `gitlab-pages.example.yml`. Publish the viewer and Current export at the site root. Each MR builds its own checkout and exposes `mr-<IID>/model.json`. Match the audience to the complete exported model. The example YAML is inactive until integrated.
- Report the destination, start command, mappings, checks performed and any remaining mock or deployment assumptions.
