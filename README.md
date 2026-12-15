# LikeC4 quarterly architecture roadmap

Keep the current architecture and planned changes in one branch. Each initiative is a named [LikeC4 model diff](https://likec4.dev/dsl/diff/). The build applies those diffs to a temporary copy in sequence. The browser uses [the comparison engine](src/compare.js) to compare the same view in any two complete snapshots.

[![Current and quarterly changes flow through the build into the comparison viewer](docs/workflow.svg)](docs/workflow.svg)

## Run the viewer

Use Node.js 24 and npm. In a fresh checkout run

```sh
npm ci
npm start
```

Open the Vite URL, usually [the local viewer](http://127.0.0.1:5173/). The default is Current. Select **Q1 2027** to see Payments added, Checkout modified and the direct bank call removed. The previous milestone becomes the baseline whenever you pick a different target. To review cumulative changes select the target first, then any other baseline. Use the swap button for the reverse direction.

- **Changes** includes removed components and connections. **Target** keeps highlights while hiding removals. Green means added, amber modified, red removed and gray unchanged.
- Expand **initiatives in this period** to see the plan across the selected interval. The counts show the net difference in the selected view. Click an item for details. Q2 → Q3 changes Receipt delivery but leaves Card payments unchanged.
- Use **Copy link** to share the current comparison. For example, `#/view/index/?from=q1&to=q3` compares System overview across two quarters. The source link opens the target JSON.

| Command | Result |
| --- | --- |
| `npm run snapshots` | Regenerate all snapshots under `.snapshots/` |
| `npm run snapshots -- --through q2` | Build Current through Q2, omitting later milestones |
| `npm run preview:q1` through `npm run preview:q4` | Start Vite with the requested quarter selected, building only through that quarter |
| `npm run validate` | Build the full sequence and check shared element views in both display modes |
| `npm test` | Validate and run the example, layout and failure-handling tests |
| `npm run build && npm run preview` | Build and serve the static site in `dist/` |
| `npm run build:pages` | Validate and build the complete Pages website under `pages/` |

After editing LikeC4 files, restart the preview or regenerate snapshots and reload the page. The viewer caches fetched models until reload. Running a partial build replaces the local snapshot set. Every production build starts from Current and regenerates all milestones.

## Author the roadmap

[architecture/roadmap.json](architecture/roadmap.json) defines the order and labels. Its first entry is always `current`. Each ID names a directory under `architecture/`. Use lowercase IDs with digits and hyphens, starting with a letter.

| Snapshot | Inputs added at this stage | Relative URL |
| --- | --- | --- |
| Current | [Model, specification and three shared views](architecture/current/) | `current/model.json` |
| Q1 2027 | [Introduce Payments and reroute charges](architecture/q1/10-payments.c4) | `q1/model.json` |
| Q2 2027 | [Publish successful payments to a queue](architecture/q2/10-payment-events.c4) | `q2/model.json` |
| Q3 2027 | [Consume events to generate draft receipts](architecture/q3/10-receipt-worker.c4) | `q3/model.json` |
| Q4 2027 | [Enable delivery](architecture/q4/10-delivery.c4) and [retire the legacy mailer](architecture/q4/20-retire-mailer.c4) | `q4/model.json` |

Put the full baseline in `architecture/current/`. Keep planned diffs outside it. Add one directly contained `.c4` file per initiative in a quarter folder. Use a unique diff ID and a sortable filename such as `10-payments.c4`. The generator sorts files lexically within each milestone. An empty quarter inherits its predecessor unchanged. Add a `.gitkeep` to track an empty folder.

For example, the Q2 change uses the Payments service created in Q1.

```likec4
diff publishPayments 'Publish successful payments' {
  add {
    extend payments {
      #delivery
    }
    events = queue 'Payment events' {
      #delivery
      description 'Queues successful payments for processing'
    }
    payments -> events 'Publishes payment'
  }
}
```

[The generator](scripts/generate-snapshots.mjs) stages one file at a time, validates it, identifies its named diff using `likec4 diff list --json`, and runs `likec4 diff apply` inside the temporary project. After each quarter it validates again and runs `likec4 export json --skip-layout`. It writes an output `roadmap.json` with initiative titles. Invalid inputs fail with the quarter or filename. A failed build leaves the prior snapshot set intact.

**Team workflow**

- For an unrelated production change, update Current once and regenerate. Any initiative invalidated by the new baseline needs review.
- To postpone work, move its file and update any dependent changes. Same-quarter dependencies require the producer to sort first. Opening a later diff in isolation may show unresolved references. Use the cumulative preview to validate it.
- When an initiative ships, incorporate only the delivered changes into Current and retire that file in the same MR. Split partially delivered work into separate files. Rebuild the entire roadmap before merging.
- Keep project, element and view IDs stable. Only shared element views are compared. Renaming IDs or redirecting connections shows a removal and addition. Native diffs can add or remove elements and connections and extend metadata or tags. For changing responsibilities this example uses metadata, since the pinned version cannot override an existing description with `extend`.
- Keep tests and example documentation in sync when changing the sample domain. Validation catches invalid references, but conflicting business intent still needs review.

## GitLab Pages

[.gitlab-ci.yml](.gitlab-ci.yml) builds all five snapshots and the viewer in one job. The default branch publishes the root site. Each MR gets a complete preview under `mr-$CI_MERGE_REQUEST_IID/` on GitLab with parallel Pages deployments enabled. All URLs are relative to the viewer, including the model URLs. Compare `/q1/model.json` with `/q3/model.json` on the main site, or the same paths under an MR preview. Each checkout supplies its own Current model and plan. The browser needs no MR discovery or GitLab token.

Review Pages access before publishing. The JSON contains the entire exported model and future plans, including information outside the selected view. Generated models, installed dependencies and build directories stay out of Git.

## Reuse with Codex

Keep this quarterly reference checkout accessible. Give an agent the absolute path to the appropriate skill, or link these directories into your Codex skills directory for cross-project use.

| Destination | Skill | Example |
| --- | --- | --- |
| New repository | [likec4-quarterly-new](skills/likec4-quarterly-new/SKILL.md) | Use `$likec4-quarterly-new` to create a roadmap in this empty checkout and verify Q1 through Q4. |
| Existing model | [likec4-quarterly-integrate](skills/likec4-quarterly-integrate/SKILL.md) | Use `$likec4-quarterly-integrate` to add quarterly comparisons under `compare/` and preserve the existing site. |

[The scaffold helper](scripts/scaffold-roadmap.mjs) refuses populated destinations. The new mode copies the starter. Existing mode creates an isolated viewer with empty quarters and no example architecture or CI job. Set `LIKEC4_CURRENT` to the host's standalone LikeC4 model directory before running the viewer's build commands. Point it at a directory of model inputs, separate from the viewer, without symlinks or pending diffs.

```sh
node scripts/scaffold-roadmap.mjs existing /path/to/host/tools/roadmap
cd /path/to/host/tools/roadmap
npm ci
export LIKEC4_CURRENT=/path/to/host/architecture
npm run build:pages
```
