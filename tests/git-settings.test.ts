import { describe, expect, it } from "vitest";

import {
  GitSettingsSchema
} from "../lib/git-service";

const validSettings = {
  repository: "example/my-application",
  branch: "main",
  authentication: "ssh" as const
};

describe("Zyntax Git settings", () => {
  it("accepts a valid GitHub repository", () => {
    expect(
      GitSettingsSchema.safeParse(
        validSettings
      ).success
    ).toBe(true);
  });

  it("accepts normal feature branch names", () => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        branch: "feature/home-page"
      }).success
    ).toBe(true);
  });

  it("supports HTTPS authentication", () => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        authentication: "https"
      }).success
    ).toBe(true);
  });

  it.each([
    "",
    "repository",
    "https://github.com/example/project",
    "git@github.com:example/project.git",
    "../project",
    "example/../project",
    "example/project.git",
    "example/project/extra",
    "example/project name"
  ])("rejects invalid repository: %s", (repository) => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        repository
      }).success
    ).toBe(false);
  });

  it.each([
    "",
    "--force",
    "../main",
    "main..other",
    "feature//test",
    "feature/.hidden",
    "branch.lock",
    "main branch"
  ])("rejects invalid branch: %s", (branch) => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        branch
      }).success
    ).toBe(false);
  });

  it("rejects unsupported authentication options", () => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        authentication: "custom"
      }).success
    ).toBe(false);
  });

  it("rejects additional command fields", () => {
    expect(
      GitSettingsSchema.safeParse({
        ...validSettings,
        command: "something unexpected"
      }).success
    ).toBe(false);
  });
});
