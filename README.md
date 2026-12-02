# The Conference Trail

**Two conferences. Four coworkers. Zero good ideas.**

A humorous, turn-based browser survival game: leave GitHub Universe in San Francisco, reach AWS re:Invent in Las Vegas before the keynote, survive the expo hall, then drag your increasingly fragile coworkers to the East Coast.

Modern flat visuals, original satirical writing, no game account, no production dependencies, and no build step. An unofficial fan project, not affiliated with GitHub, AWS, or the creators of Oregon Trail.

## Play

Once deployed, the game lives at **https://beardofedu.github.io/conference-trail/**. The URL only becomes playable after the initial implementation reaches `main` and its Pages deployment succeeds.

1. Name your Developer Advocate, Solutions Engineer, Sales rep, and Intern. Pick a vehicle and a pace.
2. Cross Bakersfield, Barstow, and the Baker thermometer to reach Las Vegas within **7 travel turns**. Resting takes a turn; supply stops, repairs, trades, and some events also consume time.
3. Visit six expo booths across the Venetian, Caesars Forum, and Mandalay Bay. Same-hotel visits cost 8 foot health; changing hotels costs 24. Pitching spends voice; each booth rewards scans and swag once. Recover with a $40 sandwich or leave whenever you like. The expo closes after 10 rounds.
4. Choose **New York City**, **Boston**, **Washington, DC**, **Atlanta**, or **Miami**. Each has a different route, landmarks, hazards, difficulty multiplier, and ending.
5. Keep someone alive and the corporate card solvent. A successful run earns a score; a coworker's death or failed expedition can leave a public tombstone.

### Stay supplied

| Resource | What it does |
|---|---|
| Travel budget | Pays for travel and recovery. Zero ends the expedition. |
| Coffee | Your food equivalent. Empty coffee causes health damage while traveling. |
| Phone battery | Drains with travel; recharge at a rest or coffee stop. Empty battery hurts the party. |
| Laptop condition | Wears down on the road and in events. Repair before your demo becomes a memorial. |
| Morale | Pace and events affect it. Zero morale adds health damage. |
| Badge scans | The main source of score. Mostly acquired at the expo and through events. |
| Swag | Trade three pieces for budget and coffee. Socks finally have liquidity. |

Empty coffee, battery, laptop condition, and morale each add 9 health damage per travel turn. Health never drops below zero. Deaths are absurd and non-graphic, but permanent: resting does not resurrect coworkers. Losing everyone, running out of budget, or missing the keynote ends the run.

The Developer Advocate gets **+4 scans per booth**, but consumes extra coffee. The Solutions Engineer repairs **15 extra laptop condition**, but drains extra battery. Sales trades earn **$35 extra**, but their networking costs **$8 each travel turn**. The Intern finds **2 coffees per travel turn**, but takes **2 extra damage whenever damaged**. Perks and flaws stop when their owner dies.

Rental cars balance speed and costs. Teslas travel faster but drain more battery. RVs protect health and devices but burn more fuel money. Buses cost less but are slower and harder on laptops. **Hustle Culture** is 35% faster with health/morale costs; **Sustainable** balances consumption; **OOO** is 20% slower with lighter consumption and better morale. Change pace while on the trail, not during an event.

New York is the hardest finish and awards the highest multiplier (1.6x). Boston has Nor'easters (1.4x); DC offers procurement side quests (1.25x); Atlanta gambles on connections (1.15x); Miami offers easy weather and crypto-bro hazards (1x). Longer routes are not necessarily harder.

Final score is rounded from **(scans × 10 + surviving coworkers × 200 + remaining budget ÷ 5) × destination multiplier**. Failed expeditions cannot submit leaderboard scores.

### Saves and privacy

Your run autosaves to this browser's local storage after every decision. Select **Resume saved expedition** after a reload. **New run** asks before deleting it. One local save per browser/origin; private browsing, clearing site data, and switching devices may lose it. The game explains unavailable storage or unsupported/corrupted saves instead of silently resetting them.

Playing needs no sign-in. Nothing is posted automatically. Public tombstone and score submissions open a prefilled GitHub Issue for you to review; submitting there requires a GitHub account. Use nicknames, not private personal or employer information.

## Run locally

From the repository root, with Python 3 installed:

```sh
python3 -m http.server 4173 --bind 127.0.0.1
```

Open http://localhost:4173. Or use `npm run serve`. Do not open `index.html` as a `file://` URL: ES modules and JSON loading require HTTP.

## Community tombstones and leaderboards

This is **asynchronous, moderated, honor-system multiplayer**, not live multiplayer. The browser reads the committed [`data/community.json`](data/community.json), never a GitHub API token. Fresh installs have empty records; there are no fake player submissions.

### Maintainer setup

Create these repository labels once (the initial setup also provisions them):

```sh
gh label create trail-tombstone --color 73549B --description "Conference Trail tombstone submission" --force
gh label create trail-score --color 1B6658 --description "Conference Trail honor-system score" --force
gh label create approved-community --color D7EE9B --description "Reviewed for public trail publication" --force
```

Enable Issues, GitHub Actions, and **Settings → Pages → Source: GitHub Actions**. The publishing workflow needs permission to push the generated community file to `main`. If branch protection blocks the built-in Actions token, explicitly allow the publishing identity through your repository rules or move publishing to a reviewed manual change; do not disable protection blindly. A failed publishing job is visible in Actions and prevents deploying stale data.

### Review a submission

1. Players use the in-game submission link, or the **Trail tombstone** / **Trail score** issue form.
2. Review all public text for abuse, personal information, spam, and plausibility. Scores cannot be verified by a static client. Reject obviously fabricated entries; even approved scores remain explicitly honor-system.
3. Keep the issue **open**, retain exactly one type label (`trail-tombstone` or `trail-score`), and add **`approved-community`**. Do not approve ordinary bug reports.
4. The **Publish Conference Trail** workflow fetches all approved open issues, paginates results, validates fields, commits a deterministic community snapshot, and deploys Pages. Players see updates after deployment and reloading.
5. Remove `approved-community`, close, or delete an issue to unpublish it on the next successful run. Edits and reopening also rebuild the snapshot. **Run workflow** can rebuild manually.

The compiler rejects unknown landmark/destination IDs, duplicate headings, multiline values, oversized names/epitaphs, and invalid scores. Malformed approved issues produce workflow warnings and are omitted. Inspect those warnings if an approval does not appear. Names are 1–24 characters, epitaphs 1–160, and scores whole numbers from 0 to 1,000,000. These bounds are not proof a run is genuine. Multiple approved submissions from one person are permitted; moderators control duplicates.

Approved tombstones appear on stretches the player has passed, matched by landmark ID. Leaderboards show the top five approved scores for each destination, ordered by score with issue number as a stable tiebreaker. Entry links lead to the source issue.

Only Actions uses the built-in `GITHUB_TOKEN`. Issue content is parsed as data, not executed or interpolated into shell commands. Public text is escaped when rendered. Do not add tokens, secrets, or authenticated API calls to the static client.

## Deployment

[`.github/workflows/pages.yml`](.github/workflows/pages.yml) publishes on `main` pushes, relevant issue lifecycle events, and manual dispatch. Jobs are serialized to prevent old snapshots overtaking newer deployments.

The community job alone has repository-content write permission. The build job checks the engine and compiler, then packages **only** `index.html`, `styles.css`, `icon.svg`, `js/`, and `data/`. The deployment job has Pages/OIDC permissions. Tests, development dependencies, and scripts are not shipped.

Community publishing and Pages deployment are in one workflow because commits made with `GITHUB_TOKEN` do **not** trigger another push workflow. Changes must reach `main` before the first normal deployment; opening a pull request alone does not publish the site.

## Development and checks

Node.js 22+ runs the dependency-free engine/compiler tests:

```sh
npm test
```

Desktop and mobile browser checks use a separate, temporary browser profile:

```sh
npm ci
npm run test:browser -- --workers=2
```

Locally this uses installed Google Chrome. In CI, Playwright uses Chromium (`npx playwright install --with-deps chromium`) with `CI=true`. The browser harness serves the game under `/conference-trail/` to verify project-site paths. It checks a complete run, all main screens, reload/resume, event decisions, death/failure submissions, escaped community text, keyboard controls, resource loading, storage errors, and mobile overflow. Screenshots/traces go to ignored `test-results/`. No submissions are posted to GitHub during tests.

[`Game checks`](.github/workflows/checks.yml) runs both suites on pull requests and `main`.

### Extend the trail

| File | Content |
|---|---|
| [`data/config.json`](data/config.json) | Role descriptions, vehicle/pace tuning, expo booths and rewards |
| [`data/routes.json`](data/routes.json) | Outbound landmarks and five destination routes/endings |
| [`data/events.json`](data/events.json) | Event writing, choices, resource/time effects, optional destination filters |
| [`js/engine.js`](js/engine.js) | Pure state transitions, role mechanics, scoring, save validation |
| [`js/app.js`](js/app.js) / [`styles.css`](styles.css) | Accessible interface and visual styling |
| [`js/community.js`](js/community.js) | Shared issue validation and submission-link generation |
| [`scripts/compile-community.js`](scripts/compile-community.js) | Paginated server-side community snapshot compiler |

Keep stable IDs unchanged for existing landmarks and destinations: saves and approved issues reference them. Route miles must ascend and end at the destination distance. Events support `budget`, `coffee`, `battery`, `laptop`, `morale`, `scans`, `swag`, `health`, and `time` effects. Optional `cost` fields disable choices whose required supplies are unavailable. Role perks are intentional game rules in the engine, not evaluated JSON code. Bump/migrate the save version when making incompatible state changes.
