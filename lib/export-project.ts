import { readFile } from "node:fs/promises";
import path from "node:path";
import JSZip from "jszip";

import {
  projectSlug,
  type ExportableProject
} from "@/lib/project-access";

import { readMedia } from "@/lib/media";

export type GeneratedFiles = Record<
  string,
  string | Buffer
>;

async function readSource(
  relativePath: string
): Promise<string> {
  return readFile(
    path.join(process.cwd(), relativePath),
    "utf8"
  );
}

export async function generateProjectFiles(
  project: ExportableProject
): Promise<GeneratedFiles> {
  const slug = projectSlug(project.name);

  const builderPackage = JSON.parse(
    await readSource("package.json")
  );

  const lucideVersion: string =
    builderPackage.dependencies["lucide-react"] ??
    "^1.94.0";

  const [
    app,
    main,
    renderer,
    model,
    registry,
    runtime,
    styles,
    positionableContent,
    alignment,
    design,
    icons,
    extraComponents,
    styledContent,
    data,
    forms,
    runtimeContext,
    runtimeUi,
    appRuntime
  ] = await Promise.all([
    readSource(
      "templates/exported-app/App.tsx.template"
    ),

    readSource(
      "templates/exported-app/main.tsx.template"
    ),

    readSource("components/Renderer.tsx"),

    readSource("lib/model.ts"),

    readSource("lib/registry.tsx"),

    readSource("lib/runtime.ts"),

    readSource("app/globals.css"),

    readSource("components/PositionableContent.tsx"),

    readSource("lib/alignment.ts"),

    readSource("lib/design.ts"),

    readSource("lib/icons.tsx"),

    readSource("lib/extra-components.tsx"),

    readSource("components/StyledContent.tsx"),

    readSource("lib/data.ts"),

    readSource("lib/forms.ts"),

    readSource("lib/runtime-context.tsx"),

    readSource("lib/runtime-ui.tsx"),

    readSource("lib/app-runtime.tsx")
  ]);

  const responsiveLayout = await readSource("lib/layout/responsive-layout.ts");
  const responsivePage = await readSource("components/runtime/ResponsivePage.tsx");

  const packageDefinition = {
    name: `zyntax-${slug}`,
    version: "1.0.0",
    private: true,
    type: "module",

    scripts: {
      dev: "vite",
      build: "tsc --noEmit && vite build",
      preview: "vite preview",
      typecheck: "tsc --noEmit"
    },

    dependencies: {
      react: "^19.1.0",
      "react-dom": "^19.1.0",
      "@dnd-kit/core": "^6.3.1",
      "lucide-react": lucideVersion,
      zod: "^3.25.0"
    },

    devDependencies: {
      "@types/node": "^22.0.0",
      "@types/react": "^19.0.0",
      "@types/react-dom": "^19.0.0",
      "@vitejs/plugin-react": "^4.7.0",
      autoprefixer: "^10.4.21",
      postcss: "^8.5.0",
      tailwindcss: "^3.4.17",
      typescript: "^5.8.0",
      vite: "^6.4.0"
    }
  };

  const tsconfig = {
    compilerOptions: {
      target: "ES2022",
      lib: ["ES2022", "DOM", "DOM.Iterable"],
      module: "ESNext",
      moduleResolution: "Bundler",
      strict: true,
      skipLibCheck: true,
      resolveJsonModule: true,
      isolatedModules: true,
      esModuleInterop: true,
      noEmit: true,
      jsx: "react-jsx",

      paths: {
        "@/*": ["./src/*"]
      }
    },

    include: ["src", "vite.config.ts"]
  };

  const files: GeneratedFiles = {
    "package.json":
      JSON.stringify(packageDefinition, null, 2) + "\n",

    "tsconfig.json":
      JSON.stringify(tsconfig, null, 2) + "\n",

    "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />

    <meta
      name="viewport"
      content="width=device-width, initial-scale=1.0"
    />

    <title>Zyntax Application</title>
  </head>

  <body>
    <div id="root"></div>

    <script
      type="module"
      src="/src/main.tsx"
    ></script>
  </body>
</html>
`,

    "vite.config.ts": `import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

export default defineConfig({
  plugins: [react()],

  base: "/",

  appType: "spa",

  resolve: {
    alias: {
      "@": fileURLToPath(
        new URL("./src", import.meta.url)
      )
    }
  }
});
`,

    "tailwind.config.cjs": `module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}"
  ],

  theme: {
    extend: {}
  },

  plugins: []
};
`,

    "postcss.config.cjs": `module.exports = {
  plugins: {
    tailwindcss: {},
    autoprefixer: {}
  }
};
`,

    ".gitignore": `node_modules
dist
.env
.env.local
*.log
.DS_Store
`,

    "src/main.tsx": main,

    "src/App.tsx": app,

    "src/globals.css": styles,

    "src/components/Renderer.tsx": renderer,

    "src/components/runtime/ResponsivePage.tsx": responsivePage,

    "src/components/PositionableContent.tsx":
      positionableContent,

    "src/components/StyledContent.tsx": styledContent,

    "src/lib/alignment.ts": alignment,

    "src/lib/data.ts": data,

    "src/lib/forms.ts": forms,

    "src/lib/runtime-context.tsx": runtimeContext,

    "src/lib/runtime-ui.tsx": runtimeUi,

    "src/lib/app-runtime.tsx": appRuntime,

    "src/lib/design.ts": design,

    "src/lib/icons.tsx": icons,

    "src/lib/extra-components.tsx": extraComponents.replaceAll(
      "/api/media/",
      "/media/"
    ),

    "src/vite-env.d.ts":
      '/// <reference types="vite/client" />\n',

    "src/lib/model.ts": model,

    "src/lib/layout/responsive-layout.ts": responsiveLayout,

    "src/lib/registry.tsx": registry,

    "src/lib/runtime.ts": runtime,

    "src/project.json":
      JSON.stringify(
        {
          name: project.name,
          definition: project.definition
        },
        null,
        2
      ) + "\n",

    "README.md": `# Exported Zyntax Application

Generated using Zyntax.

## Requirements

Node.js 22 LTS and npm.

## Install dependencies

\`\`\`bash
npm install
\`\`\`

## Run locally

\`\`\`bash
npm run dev
\`\`\`

## Create a production build

\`\`\`bash
npm run build
\`\`\`

Build output is written to dist/.

## Application model

The application pages, components and workflow
definitions are stored in src/project.json.

The application is self-contained and does not
require the Zyntax editor or PostgreSQL.

Navigation uses standard browser routes such as /login.

Legacy hash routes such as /#/login are also supported.

Production hosting must serve index.html as the fallback
for application routes.

## Features

The exported app includes forms, client-side validation,
JSON or multipart request bodies, API calls, data bindings,
repeaters, dynamic routes, page protection, session checks,
conditional visibility and simple actions.

The connected backend APIs must allow the frontend origin
through CORS where needed. Do not put private API secrets
in the project files.
`
  };

  const mediaReferences = new Set<string>();

  for (const page of project.definition.pages) {
    for (const component of page.components) {
      if ("asset" in component && component.asset) {
        mediaReferences.add(component.asset);
      }
    }
  }

  let totalMediaBytes = 0;

  const MAX_EXPORTED_MEDIA = 100 * 1024 * 1024;

  for (const filename of mediaReferences) {
    const buffer = await readMedia(filename);

    totalMediaBytes += buffer.byteLength;

    if (totalMediaBytes > MAX_EXPORTED_MEDIA) {
      throw new Error("Export exceeds 100 MB of media.");
    }

    files[`public/media/${filename}`] = buffer;
  }

  return files;
}

export async function generateProjectZip(
  project: ExportableProject
): Promise<Buffer> {
  const files = await generateProjectFiles(project);

  const zip = new JSZip();

  for (const [filename, contents] of Object.entries(
    files
  )) {
    zip.file(filename, contents);
  }


  return zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",

    compressionOptions: {
      level: 6
    }
  });
}
