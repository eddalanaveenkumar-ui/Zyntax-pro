import {
  expect,
  test,
  type Locator,
  type Page
} from "@playwright/test";

async function drag(
  page: Page,
  source: Locator,
  target: Locator
) {
  const from = await source.boundingBox();
  const to = await target.boundingBox();

  if (!from || !to) {
    throw new Error("Drag source or target is not visible.");
  }

  await page.mouse.move(
    from.x + from.width / 2,
    from.y + from.height / 2
  );

  await page.mouse.down();

  await page.mouse.move(
    from.x + from.width / 2 + 12,
    from.y + from.height / 2,
    { steps: 5 }
  );

  await page.mouse.move(
    to.x + to.width / 2,
    to.y + 140,
    { steps: 25 }
  );

  await page.mouse.up();
}

test("create, edit, save, reload and preview navigation", async ({
  page,
  context,
  request
}) => {
  const projectName = `Acceptance ${Date.now()}`;

  await page.goto("/");

  await page.getByLabel("Project name").fill(projectName);

  await page.getByRole("button", {
    name: "Create project"
  }).click();

  await page.waitForURL(/\/editor\?id=/);

  const id = new URL(page.url()).searchParams.get("id");

  expect(id).toBeTruthy();

  try {
    await expect(
      page.getByTestId("page-/")
    ).toBeVisible();

    const answers = ["Home screen", "/home"];

    page.on("dialog", async (dialog) => {
      if (dialog.type() === "prompt") {
        await dialog.accept(answers.shift() ?? "");
      } else {
        await dialog.accept();
      }
    });

    // Create the second page.
    await page.getByRole("button", {
      name: "+ Page"
    }).click();

    await expect(
      page.getByTestId("page-/home")
    ).toBeVisible();

    // Return to the root page.
    await page.getByTestId("page-/").click();

    // Drag an actual palette button onto the canvas.
    await drag(
      page,
      page.getByTestId("palette-button"),
      page.getByTestId("canvas")
    );

    await expect(
      page.getByTestId("component-button1")
    ).toBeVisible();

    // Configure its properties.
    await page.getByLabel("Label", {
      exact: true
    }).fill("Go to Home");

    await page.getByRole("button", {
      name: "+ Navigate"
    }).click();

    await page.getByLabel("Target page")
      .selectOption("/home");

    // Save to PostgreSQL.
    await page.getByRole("button", {
      name: "Save",
      exact: true
    }).click();

    await expect(
      page.getByText("All changes saved")
    ).toBeVisible();

    // Reload and verify persistence.
    await page.reload();

    const component = page.getByTestId(
      "component-button1"
    );

    await expect(component).toContainText("Go to Home");

    await component.click();

    await expect(
      page.getByLabel("Label", { exact: true })
    ).toHaveValue("Go to Home");

    await expect(
      page.getByLabel("Target page")
    ).toHaveValue("/home");

    // Open the independent preview.
    const previewPromise = context.waitForEvent("page");

    await page.getByRole("button", {
      name: /Preview/
    }).click();

    const preview = await previewPromise;

    await preview.waitForLoadState();

    await expect(
      preview.getByTestId("preview-route")
    ).toHaveText("/");

    await preview.getByRole("button", {
      name: "Go to Home"
    }).click();

    // Verify that the second page is displayed.
    await expect(
      preview.getByTestId("preview-route")
    ).toHaveText("/home");

    await expect(
      preview.getByTestId("preview-page-name")
    ).toHaveText("Home screen");

    await preview.close();
  } finally {
    // Remove the test project using its current revision.
    if (id) {
      const read = await request.post("/api/projects", {
        data: { op: "read", id }
      });

      if (read.ok()) {
        const project = await read.json();

        await request.post("/api/projects", {
          data: {
            op: "delete",
            id,
            revision: project.revision
          }
        });
      }
    }
  }
});
