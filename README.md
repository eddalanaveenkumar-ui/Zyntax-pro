# Zyntax

Zyntax is a local visual application builder built with
Next.js, React, TypeScript, Tailwind CSS, dnd-kit, Prisma,
PostgreSQL and React Flow.

## Security warning

This MVP has no authentication, authorization, project ownership
or tenant isolation.

Use it only for local development or inside a trusted environment.

Do not expose the application or its database publicly.

It is not production-secure.

## Prerequisites

- Node.js 22 LTS
- npm 10 or later
- Docker Engine or Docker Desktop
- Docker Compose v2
- Git, recommended

Check your installation:

```bash
node --version
npm --version
docker --version
docker compose version
```

## 1. Install dependencies

```bash
npm install
```

Commit the resulting package-lock.json after verifying the
installation and tests.

## 2. Configure environment variables

Create a local environment file:

```bash
cp .env.example .env
```

Generate a random local database password:

```bash
node -e "console.log(require('node:crypto').randomBytes(24).toString('hex'))"
```

Replace both occurrences of:

```text
replace_with_a_local_random_password
```

in `.env` with the generated value.

Alternatively, in a POSIX shell, create the complete environment
file automatically:

```bash
PASSWORD="$(node -e "process.stdout.write(require('node:crypto').randomBytes(24).toString('hex'))")"

cat > .env <<EOF
POSTGRES_USER=visualstack
POSTGRES_PASSWORD=$PASSWORD
POSTGRES_DB=visualstack
DATABASE_URL=postgresql://visualstack:$PASSWORD@127.0.0.1:5432/visualstack?schema=public
EOF

unset PASSWORD
```

Do not commit `.env`.

## 3. Start PostgreSQL

```bash
docker compose up -d --wait
```

Check its status:

```bash
docker compose ps
```

PostgreSQL is bound to localhost on port 5432.

### This machine: local PostgreSQL 18 without Docker

Docker is not installed on this machine. Instead, Zyntax uses a
separate local PostgreSQL 18 cluster stored outside the project:

- Data directory: `%LOCALAPPDATA%\visualstack\pgdata`
- Address: `127.0.0.1:5433` (the existing PostgreSQL service on 5432
  is left untouched)
- Logs: `%LOCALAPPDATA%\visualstack\`

The generated `.env` already points `DATABASE_URL` at port 5433.
Start and stop it with:

```powershell
& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "$env:LOCALAPPDATA\visualstack\pgdata" -l "$env:LOCALAPPDATA\visualstack\postgres.log" -o "-p 5433 -h 127.0.0.1" start

& "C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe" -D "$env:LOCALAPPDATA\visualstack\pgdata" stop
```

## 4. Generate Prisma Client and apply migrations

```bash
npm run db:generate
npm run db:migrate
```

## 5. Start Zyntax

```bash
npm run dev
```

Open:

http://127.0.0.1:3000

Use the exact address above for local development.

## 6. Run checks

TypeScript:

```bash
npm run typecheck
```

Unit tests:

```bash
npm test
```

Combined check:

```bash
npm run check
```

Build:

```bash
npm run build
```

## 7. Browser and API integration tests

Install Chromium:

```bash
npx playwright install chromium
```

On Linux, if browser system dependencies are missing:

```bash
npx playwright install --with-deps chromium
```

Ensure PostgreSQL is running and migrations have been applied.

Run:

```bash
npm run test:e2e
```

Playwright starts a development server automatically when
one is not already running.

Integration tests create temporary database records.

Prefer a separate development database for automated testing.
The supplied tests attempt to delete their records afterward.

## Using the editor

1. Create a project.
2. Use + Page to add another page.
3. Add components from the left palette: drag them onto the canvas
   or click them.
4. Select an element on the canvas or in the Layers panel to edit
   its properties.
5. Drag elements freely on the canvas. Resize with the eight
   handles. Double-click text, headings, buttons or badges to edit
   their text in place.
6. Use the Pages, Layers and Components sections to manage the page.
7. Select a button or form to configure its event workflow.
8. Save the project.
9. Open Preview.
10. Click Export ZIP to download the standalone application.
11. Click GitHub to test a repository connection and push.

Preview always loads saved data, not the editor draft. Export and
GitHub push also require the project to be saved first.

## Free-form design canvas (Phase 1)

The editor is a Figma-like free-form workspace:

- **Canvas**: each page has a canvas size (default 1440 × 900). Use
  the size menu in the bottom bar to switch between device presets.
- **Move and resize**: drag any element to move it, also inside a
  container. Eight resize handles resize from corners or edges.
  Shift keeps the aspect ratio. Alt resizes from the center.
  Alt + drag duplicates. Locked elements do not move.
- **Selection**: click to select, Shift + click to multi-select,
  drag empty space for a selection rectangle. Space + drag or the
  Hand tool pans the canvas. Ctrl + mouse wheel zooms toward the
  cursor (10% to 400%).
- **Alignment guides**: moving elements snap to parent edges and
  center, and to sibling edges and centers. Pink guide lines show
  the match. Hold Alt to turn snapping off.
- **Inline text editing**: double-click a heading, text, button or
  badge to edit its text. Escape or clicking outside finishes.
- **Layers panel**: search layers, rename on double-click, show or
  hide, lock, reorder (Front / Up / Down / Back), duplicate, group,
  ungroup and delete. Selection stays in sync with the canvas.
- **Keyboard shortcuts**: V select, H hand, T add text, Shift + A
  focus component search, arrows move 1 px (Shift + arrows 10 px),
  Delete removes, Escape exits, Ctrl + Z undo, Ctrl + Shift + Z or
  Ctrl + Y redo, Ctrl + C / X / V copy, cut, paste, Ctrl + D
  duplicate, Ctrl + A select all page-level elements, Ctrl + G
  group, Ctrl + Shift + G ungroup, Ctrl + ] / [ send forward or
  backward, Ctrl + Shift + ] / [ send to front or back, Shift + 1
  fit canvas, Shift + 2 fit selection, Ctrl + S save.
- **Context menu**: right-click an element for copy, paste,
  duplicate, group, order, lock, hide and delete actions.
- **Properties**: the Position & Size panel edits X, Y, W, H,
  rotation and lock in pixels.

Old projects still load: components without pixel layout keep their
flow layout or old percentage position until you move them.

This update covers Phase 1 only. Responsive breakpoints and device
frames, component states, the visual timeline, design tokens,
reusable components, typed data binding, extended workflows, live
code, generated React source export and prebuilt templates are not
included yet.

## Page rules

- Every application has a root page at `/`.
- The root page can be renamed but cannot be deleted.
- Other routes may contain lowercase letters, numbers, hyphens
  and slash-separated segments.
- Routes must be unique within the project.
- Changing an existing route updates internal navigation actions.
- Deleting a referenced page leaves a missing-page action so the
  user can identify and repair it.

## Components

- Layout: Container, Form, Divider, Spacer
- Typography: Heading, Text, Badge
- Inputs: Button, Text input (text, email, password, number, phone,
  date, time), Textarea, Checkbox, Dropdown
- Media: Image, Video, Audio
- Icons & Branding: Icon, Avatar / Profile, Logo
- Display: Progress bar

Forms provide a built-in submit button and use native browser
required-field validation.

A Button inside a Form remains a normal button and runs its own
onClick workflow.

## Design, animations and media

Every component has a collapsible **Design & Appearance** section
with colors, gradients, borders, typography, size, opacity, shadow,
hover effects and transitions. The **Animation** section offers
14 preset effects with duration, delay, easing, repeat count and
load/hover/click triggers, plus a preview button.

Icons come from a curated Lucide set. Media components are uploaded
through `/api/media` and stored as content-addressed files in
`storage/media/` (ignored by Git). Project JSON stores only the
media reference, not the file contents. Images may be up to 10 MB;
audio and video up to 50 MB. SVG, HTML and executable files are
rejected.

All design, animation and media fields are optional, so existing
saved projects remain valid. No database migration is needed.

### Page background

Click an empty part of the sheet (or press Esc) to select the page.
The right panel then sets its background color and background image.
The image is a link that starts with `https://`; it is not uploaded
or copied into exported apps, so the original must stay online. The
background fills the whole browser window in Preview and in
exported apps.

## Workflows

Supported events:

- Button: onClick
- Form: onSubmit

Supported actions:

- Navigate
- Show notification
- Set page variable

Actions run in sequence.

Navigation terminates the current workflow and resets page-local
variables.

Example:

1. Add a Text component containing `{{message}}`.
2. Add a Button.
3. Add a Set variable action.
4. Set its name to `message`.
5. Set its static value to `Hello Zyntax`.
6. Save and open Preview.
7. Click the button.

The text component displays the assigned value.

No arbitrary expressions or JavaScript are evaluated.

## Exporting a project (ZIP)

**Export ZIP** downloads the last saved project as a standalone
React + Vite + TypeScript application.

```text
my-application.zip
├── package.json
├── index.html
├── vite.config.ts
├── tsconfig.json
├── tailwind.config.cjs
├── postcss.config.cjs
├── README.md
├── .gitignore
├── public/
│   └── media/               (referenced media files)
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── globals.css
    ├── project.json
    ├── vite-env.d.ts
    ├── components/
    │   ├── Renderer.tsx
    │   ├── PositionableContent.tsx
    │   └── StyledContent.tsx
    └── lib/
        ├── alignment.ts
        ├── design.ts
        ├── extra-components.tsx
        ├── icons.tsx
        ├── model.ts
        ├── registry.tsx
        └── runtime.ts
```

Run the exported application:

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

The exported application is independent of Zyntax: no PostgreSQL,
no Prisma, no editor and no `.env` file are included or required.
Navigation uses standard browser routes such as `/login`. Legacy
hash routes such as `/#/login` are also supported. Production
hosting must serve `index.html` as the fallback for application
routes.

The ZIP is generated from `templates/exported-app/` plus the shared
`Renderer`, `PositionableContent`, `StyledContent`, `alignment`,
`design`, `icons`, `extra-components`, `model`, `registry` and
`runtime` source files. Referenced media files are copied into
`public/media/` (up to 100 MB per export). Keep those files in place
for the export API to work.

## Pushing to GitHub

Zyntax pushes the generated application using the local `git`
installation and your existing SSH or HTTPS (Git Credential Manager)
authentication. No GitHub API key, token or OAuth app is required.

Enable the integration in `.env`:

```dotenv
ZYNTAX_ENABLE_GIT=true
ZYNTAX_LOCAL_ORIGIN=http://127.0.0.1:3000
```

Open Zyntax at the configured origin, open a project, and click
**GitHub**. Enter `owner/repository`, choose SSH or HTTPS, a branch
and a commit message, then use **Test connection** and
**Push changes**.

- Only generated files under `zyntax/<project-id>/` are staged and
  committed. Existing repository files are preserved.
- Pushes are normal (never forced). Unchanged output reports
  `No changes to push.`
- If the selected branch does not exist, a new branch is created
  containing the generated application folder.
- Repository settings are remembered in this browser's local storage.
- Git runs on the machine hosting Zyntax, so keep the server local or
  inside a trusted environment.

Git prerequisites:

```bash
git --version
git config --global user.name
git config --global user.email
ssh -T git@github.com   # only when using SSH
```

## Data model

Each project is stored in PostgreSQL as a single row containing:

- Project UUID
- Name
- Versioned JSONB application definition
- Revision number
- Creation and modification timestamps

The JSON definition contains all pages, component definitions
and workflows.

The server validates definitions when saving and loading.

Concurrent saves use optimistic revision checking.

## Development utilities

Open Prisma Studio:

```bash
npm run db:studio
```

Stop PostgreSQL without deleting its data:

```bash
docker compose down
```

Reset the local database completely:

```bash
docker compose down -v
docker compose up -d --wait
npm run db:migrate
```

WARNING: Removing the volume deletes every local project.

## Known limitations

- No authentication or user isolation.
- No public deployment of generated applications.
- Explicit saves only; no autosave.
- Desktop-first editor.
- Design tools for drawing new shapes (Frame, Rectangle, Ellipse,
  Line) and the image shortcut are not included yet; use the
  component palette instead.
- Elements in the normal flow layout have no resize handles until
  they get pixel layout (drag them on the canvas or enable free
  layout in the inspector).
- Rulers, custom ruler guides, grid overlay and the rotation handle
  are not included yet; rotation is set in the inspector.
- Layers can be reordered with buttons, not by dragging.
- The icon library is a curated Lucide selection, not every Lucide
  icon.
- Media is stored on the local filesystem, not cloud storage.
- Removing a media reference does not delete the stored file, and
  removed files stay in Git history.
- Media playback depends on browser codec support.
- Some design controls apply only to certain component types.
- Internal form submit buttons have no separate design inspector.
- Sibling order is changed using the Layers panel buttons.
- No custom CSS or executable user code.
- No persistent variables for generated applications.
- No custom form submission endpoints.
- No external navigation or API integrations.
- Workflows are linear, without branching or loops.
- Up to 50 pages per project.
- Up to 300 components per page.
- Up to 30 actions per workflow.
- Maximum nesting depth of 12.
- Maximum API request body size of 4 MB.
- Project-level JSONB saves are intended for small projects.
- Export and GitHub push always use the last saved revision.
- Repository creation still happens manually on GitHub.
- GitHub settings are remembered per browser, not in PostgreSQL.
- Exported source is schema-driven React code, not generated JSX per
  component.
- Edits made directly to generated files may be overwritten by later
  pushes.
- Export templates and runtime source files must remain available to
  the local Next.js server.
- The Git integration runs on the machine hosting the Next.js server;
  do not expose a server with local Git credentials publicly.
