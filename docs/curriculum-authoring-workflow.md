# Curriculum module authoring workflow

This guide is the canonical authoring contract for one Poker Academy module in
one language. It uses the frozen Phase 1 `moduleImportV1Schema` and the Phase 3
local validation pipeline. It does not change module identity, storage,
publishing, authentication, progress, or access architecture.

The minimal template is stored outside the production `content/` root at:

```text
examples/curriculum-authoring/content/beginner/beginner-30/en.json
```

The nested `content/beginner/beginner-30/en.json` portion deliberately mirrors a
valid Phase 3 content root so the unchanged validator can check it. The example
directory is not an import source. Copy the object into the production
`content/<courseId>/<moduleId>/<language>.json` path before authoring.

The template is deliberately labeled as placeholder content and uses
`published: false`. Replace every bracketed value and the
`authoring-placeholder` tag before any real draft import. Change `id`,
`courseId`, `moduleNumber`, and `order` together for the selected existing
module. Never allocate a new module ID.

## Canonical module JSON

The minimal file is also the canonical starting shape:

```json
{
  "schemaVersion": 1,
  "id": "beginner-30",
  "courseId": "beginner",
  "moduleNumber": 30,
  "order": 30,
  "language": "en",
  "slug": "replace-with-module-slug",
  "title": "[Replace with module title]",
  "description": "[Replace with a concise module description.]",
  "estimatedMinutes": 15,
  "difficulty": "beginner",
  "access": "authenticated",
  "published": false,
  "tags": ["authoring-placeholder"],
  "expectedRevision": null,
  "blocks": [
    {
      "id": "heading-01-introduction",
      "type": "heading",
      "order": 1,
      "level": 1,
      "title": "[Replace with opening heading]"
    }
  ]
}
```

JSON must contain no comments or trailing commas. The schema is strict: unknown
fields are validation errors. Add only the documented fields for each block.

## Module fields

| Field | Required authoring rule |
| --- | --- |
| `schemaVersion` | Must be the number `1`. |
| `id` | One existing course-local stable ID from the approved catalog: `beginner-01`–`beginner-30`, `advanced-01`–`advanced-40`, `tournament-01`–`tournament-10`, `cash-01`–`cash-08`, or `live-01`–`live-07`. Never translate or renumber it. Global curriculum numbers 1–95 are derived by course and are not stored in the stable ID. |
| `courseId` | `beginner`, `advanced`, `tournament`, `cash`, or `live`; it must match `id`. |
| `moduleNumber` | Integer encoded by `id`, without leading zero in JSON. |
| `order` | Course-local integer in the approved range: Beginner 1–30, Advanced 1–40, Tournament 1–10, Cash 1–8, or Live 1–7. Keep it identical across translations. |
| `language` | `en`, `de`, `es`, `fr`, or `fa`; it must match the filename. Create only translations that actually exist. |
| `slug` | Lowercase ASCII letters/numbers joined by single hyphens; maximum 160 characters. It may be localized, but must remain URL-safe. |
| `title` | Localized, non-empty title; maximum 500 characters. |
| `description` | Localized, non-empty course-list description; maximum 5,000 characters. |
| `estimatedMinutes` | Integer `1`–`480`; keep it identical across translations. |
| `difficulty` | `beginner`, `intermediate`, or `advanced`; keep it identical across translations. |
| `access` | Must remain `authenticated`. `premium` is reserved but not enabled. |
| `published` | Required boolean. Keep authoring sources `false`; this field does not replace the revision-pointer publishing workflow. |
| `tags` | Zero to 32 localized non-empty strings, each at most 100 characters. Values must be unique ignoring case. |
| `expectedRevision` | `null` for a first draft. For an update, use the exact current draft/published revision ID returned by a fresh plan. It is language-specific concurrency protection. |
| `blocks` | One to 500 strict block objects. IDs and order numbers must be unique within the module. |

The Phase 3 batch validator also requires `courseId`, `moduleNumber`, `order`,
`estimatedMinutes`, `difficulty`, and `access` to match across translations.

Poker terms use exact semantic tokens such as `{POKER:BTN}` and
`{POKER:THREE_BET}` from `src/content/pokerTerminology.ts`; do not translate a
token ID or replace it with raw HTML. See
`docs/localization-and-training-extensibility.md` for terminology policy,
bidirectional rendering, and source/translation token-parity requirements.

## Block identity and ordering

Every block requires:

- `id`: a stable, non-empty identifier, maximum 160 characters;
- `type`: one of the ten types below;
- `order`: a unique integer from 1 through 1,000.

Use contiguous order values starting at 1. Keep block IDs and the relative order
of shared blocks the same across translations. The schema permits intentional
translation differences, but the batch validator reports alignment warnings.

## Block types

### `heading`

Use for the module title section or a meaningful section boundary. Prefer one
level-1 opening heading, level 2 for major sections, and level 3 for subsections.

```json
{
  "id": "heading-02-core-idea",
  "type": "heading",
  "order": 2,
  "level": 2,
  "title": "[Section heading]",
  "subtitle": "[Optional section context]"
}
```

`level` must be `1`, `2`, or `3`. `title` is required (maximum 500
characters); `subtitle` is optional (maximum 1,000).

### `text`

Use for explanations and connected instructional prose. Keep one conceptual
unit per block so it can be reviewed and translated cleanly.

```json
{
  "id": "text-03-explanation",
  "type": "text",
  "order": 3,
  "content": "[First paragraph.]\n\n[Second paragraph with **bold**, *emphasis*, or `inline code`.]"
}
```

`content` is required and may contain up to 200,000 characters. The current
safe renderer supports paragraphs separated by blank lines, `###` subheadings,
list paragraphs whose lines begin with `- ` or `* `, and the inline forms
`**bold**`, `*emphasis*`, and `` `code` ``. Do not put raw HTML in text blocks.

### `image`

Use for a supporting visual that is not primarily a structured infographic.
Every image needs meaningful localized alternative text.

```json
{
  "id": "image-04-topic-diagram",
  "type": "image",
  "order": 4,
  "src": "/images/beginner/module-30/img-01-topic-diagram.webp",
  "alt": "[Describe the information conveyed by the image]",
  "caption": "[Optional localized caption]"
}
```

`src` must be a safe local absolute asset path or a credential-free `https:`
URL. Local files must exist under `public/` with exact case. `alt` is required
(maximum 1,000 characters); `caption` is optional (maximum 2,000).

### `infographic`

Use for a chart, matrix, range visualization, positional table, or another
information-dense visual. Use `custom` with `src` for an authored asset.

```json
{
  "id": "infographic-05-topic-map",
  "type": "infographic",
  "order": 5,
  "infographicType": "custom",
  "title": "[Infographic title]",
  "src": "/images/beginner/module-30/infographic-01-topic-map.webp",
  "alt": "[Describe the relationships shown]",
  "caption": "[Optional localized caption]"
}
```

`infographicType` must be `hand_ranks`, `positions_table`, `pot_odds_matrix`,
`range_chart`, or `custom`. `title` is required (maximum 500 characters).
`data`, `src`, `alt`, and `caption` are schema-optional; for an asset-backed
infographic, always provide `src` and useful `alt`. An optional `data` value
must be a JSON object. `src` follows the image source policy, `alt` allows 1,000
characters, and `caption` allows 2,000.

### `interactive-example`

Use when learner input, decision-making, or feedback materially improves the
lesson. The HTML exercise is authored and tested separately.

```json
{
  "id": "interactive-06-example-slug",
  "type": "interactive-example",
  "order": 6,
  "exampleId": "beginner-30-example-slug",
  "htmlPath": "/interactive/beginner/module-30/example-slug/exercise.html",
  "title": "[Exercise title]",
  "description": "[What the learner should do]",
  "height": 520,
  "question": "[Optional question]",
  "scenarioCards": ["[Card]"],
  "tablePosition": "[Position]",
  "explanation": "[Optional feedback or explanation]"
}
```

`exampleId`, `htmlPath`, `title`, and `description` are required. `exampleId`
allows 160 characters, `title` allows 500, and `description` allows 2,000.
`htmlPath` must be a trusted local path beneath `/interactive/`; the filename
does not have to be `index.html`. Optional `height` is an integer from 200
through 2,000. `question` allows 2,000 characters, `scenarioCards` has at most
20 strings of at most 16 characters, `tablePosition` allows 64 characters, and
`explanation` allows 10,000. Delete unused optional fields.

### `poker-tip`

Use for a concise, actionable recommendation that supplements the main
explanation rather than replacing it.

```json
{
  "id": "tip-07-actionable-note",
  "type": "poker-tip",
  "order": 7,
  "title": "[Optional tip title]",
  "tip": "[Actionable tip]",
  "authorNote": "[Optional attribution or context]"
}
```

`tip` is required (maximum 10,000 characters). `title` is optional and allows
500 characters; `authorNote` is optional and allows 1,000.

### `warning`

Use for a consequential mistake, misconception, or unsafe shortcut. Do not use
it merely for emphasis.

```json
{
  "id": "warning-08-common-error",
  "type": "warning",
  "order": 8,
  "title": "[Optional warning title]",
  "message": "[Describe the error and how to avoid it]"
}
```

`message` is required (maximum 10,000 characters); `title` is optional and
allows 500.

### `key-concept`

Use for a definition or principle the learner must retain.

```json
{
  "id": "concept-09-core-principle",
  "type": "key-concept",
  "order": 9,
  "concept": "[Concept name]",
  "takeaway": "[Concise explanation or application]"
}
```

Both fields are required. `concept` allows 1,000 characters and `takeaway`
allows 10,000.

### `summary`

Use near the end to consolidate the module’s major takeaways. Bullets should be
specific enough to stand alone during review.

```json
{
  "id": "summary-10-takeaways",
  "type": "summary",
  "order": 10,
  "title": "[Optional summary title]",
  "bullets": [
    "[First takeaway]",
    "[Second takeaway]"
  ]
}
```

One to 100 non-empty bullets are required; each allows up to 5,000 characters.
`title` is optional and allows 500.

### `divider`

Use sparingly to separate major visual sections when another heading would be
unnecessary.

```json
{
  "id": "divider-11-before-review",
  "type": "divider",
  "order": 11,
  "style": "subtle"
}
```

`style` is optional and may be `subtle`, `line`, or `cards`.

## Naming conventions

All names use lowercase ASCII kebab-case. Keep authored paths and actual file
case identical so validation behaves consistently on Windows and Linux.

| Item | Convention | Example |
| --- | --- | --- |
| Module source | `content/<courseId>/<moduleId>/<language>.json` | `content/advanced/advanced-12/fr.json` |
| Block ID | `<type-prefix>-<two-digit-sequence>-<semantic-slug>` | `concept-07-core-principle` |
| Image file | `img-<two-digit-sequence>-<semantic-slug>.<ext>` | `img-02-decision-tree.webp` |
| Image path | `/images/<courseId>/module-<NN>/<filename>` | `/images/advanced/module-12/img-02-decision-tree.webp` |
| Infographic file | `infographic-<two-digit-sequence>-<semantic-slug>.<ext>` | `infographic-01-range-map.svg` |
| Infographic path | `/images/<courseId>/module-<NN>/<filename>` | `/images/advanced/module-12/infographic-01-range-map.svg` |
| Interactive directory | `public/interactive/<courseId>/module-<NN>/<example-slug>/` | `public/interactive/advanced/module-12/decision-example/` |
| Interactive file | Any descriptive lowercase `.html` filename | `decision-lab.html` |
| Interactive JSON path | `/interactive/<courseId>/module-<NN>/<example-slug>/<file>.html` | `/interactive/advanced/module-12/decision-example/decision-lab.html` |
| Interactive `exampleId` | `<moduleId>-<example-slug>` | `advanced-12-decision-example` |
| Batch manifest | `<scope>-<language-or-cohort>.json` | `advanced-12-all-languages.json` |

Block IDs describe function, not translated wording. Keep them stable when text
is edited and reuse them across languages. If a block is permanently removed,
do not recycle its ID for unrelated content.

Prefer `.webp` for raster lesson graphics and `.svg` for suitable vector
infographics. Use another supported web format only when it has a concrete
quality, animation, or compatibility benefit.

## Recommended folder structure for one complete module

```text
content/
  advanced/
    advanced-12/
      en.json
      de.json
      es.json
      fr.json
  batches/
    advanced-12-all-languages.json
public/
  images/
    advanced/
      module-12/
        img-01-decision-tree.webp
        infographic-01-range-map.svg
  interactive/
    advanced/
      module-12/
        decision-example/
          decision-lab.html
```

The batch manifest contains references only:

```json
{
  "schemaVersion": 1,
  "batchName": "advanced-12-all-languages",
  "files": [
    "../advanced/advanced-12/en.json",
    "../advanced/advanced-12/de.json",
    "../advanced/advanced-12/es.json",
    "../advanced/advanced-12/fr.json"
  ]
}
```

Create only the language files actually ready for the same cohort. Never put
inline module content in a batch manifest.

## Authoring workflow

1. **Create the source module.** Copy the minimal object to the exact target
   path. Change `id`, `courseId`, `moduleNumber`, and `order` as one identity;
   fill all bracketed values; remove the placeholder tag; keep
   `expectedRevision: null` for a new translation and `published: false`.
2. **Validate source structure.** Run:

   ```powershell
   npm run content:validate -- content/<courseId>/<moduleId>/en.json
   ```

   Resolve every `ERROR`. Review warnings rather than suppressing them.
3. **Add assets.** Put selected image and infographic files under the module’s
   `public/images/.../module-<NN>/` directory, then add their blocks and
   logical `/images/...` paths to the JSON. Never embed binary data in JSON.
4. **Validate assets.** Run the same validation command. It checks local file
   existence, containment, exact casing, safe URLs, and approximate revision
   size. It does not download external HTTPS images.
5. **Add interactive examples.** After the standalone exercise exists, add an
   `interactive-example` block that points to its trusted `/interactive/...`
   path. The validator reads file metadata only; it does not execute the HTML.
6. **Validate again.** Run local validation, then manually exercise every added
   interactive through the course UI at its intended dimensions.
7. **Create translations.** Copy the reviewed source into `de.json`, `es.json`,
   `fr.json`, and/or `fa.json` only when that translation is real. Translate
   ordinary prose, captions, alternative text, and learner-facing block
   content. Preserve invariant fields, shared block IDs, and every semantic
   poker token exactly. Create a batch manifest and validate it to receive
   cross-language alignment warnings and token-parity errors.
8. **Dry-run.** First run the write-capable Phase 4 command without a target or
   `--commit`; this performs local validation only:

   ```powershell
   npm run content:import -- content/batches/<module-cohort>.json
   ```

   It must end with `NO DATA WAS WRITTEN`. Then inspect a read-only plan against
   the Firestore Emulator or the explicitly selected environment, still without
   `--commit`. Confirm every result is the expected `CREATE`, `UPDATE_DRAFT`, or
   `NO_OP`; resolve every `CONFLICT` or `INVALID` result.
9. **Import as draft.** Use the existing Phase 4 command with an explicit
   project, database, actor, and the approved write flags. Use the Emulator
   first. A draft import creates an immutable revision and advances only the
   draft pointer; it does not publish student content.
10. **Admin preview.** Open the imported module/language in the existing Admin
    CMS. Review headings, prose, images, alternative text, infographics,
    exercise loading/completion, responsive layout, and translation selection.
    Do not publish while any placeholder or unresolved review item remains.
11. **Publish.** Confirm the draft is verified, obtain final editorial approval,
    and use the existing Admin publish action or Phase 4 publish command. This
    advances the published revision pointer; editing the source field
    `published` is not a substitute for publication.

For any update after the first import, create a fresh read-only plan and copy
the current revision ID into that language file’s `expectedRevision`. Never
guess or reuse a stale revision token.

## Publish-ready checklist

- [ ] File path is exactly `content/<courseId>/<stableModuleId>/<language>.json`.
- [ ] Stable ID, course, module number, and order are correct and unchanged.
- [ ] No bracketed text, `placeholder`, fixture, demo, or test content remains.
- [ ] Title, description, estimated time, difficulty, and tags are final.
- [ ] `access` is `authenticated` and `published` remains `false` in source.
- [ ] Every block has a stable semantic ID and a unique contiguous order.
- [ ] Block types are used intentionally; optional empty fields are removed.
- [ ] Prose has completed editorial and subject-matter review.
- [ ] Every image/infographic exists at the exact referenced case-sensitive path.
- [ ] Every meaningful visual has accurate localized alternative text.
- [ ] Asset dimensions, legibility, compression, and mobile rendering are approved.
- [ ] Every interactive path is local beneath `/interactive/` and its file exists.
- [ ] Every interactive was manually completed through the course UI.
- [ ] Translation invariant fields match the source module.
- [ ] Shared translation block IDs/order align, or warnings are explicitly reviewed.
- [ ] Every semantic poker token is known, well formed, and has source/translation parity.
- [ ] `expectedRevision` is `null` for new content or matches a fresh plan for updates.
- [ ] Local file or batch validation reports zero errors.
- [ ] Approximate revision size is below the error threshold; warnings are reviewed.
- [ ] Dry-run reports only expected actions and confirms no data was written.
- [ ] Draft import completed in the intended explicit Firebase target.
- [ ] Imported draft checksum verification succeeded.
- [ ] Admin preview passed for content, assets, interactions, language, and layout.
- [ ] Final publication approval is recorded before advancing the published pointer.
