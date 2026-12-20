import { execFile } from "node:child_process";

import {
  mkdir,
  mkdtemp,
  rm,
  writeFile
} from "node:fs/promises";

import { tmpdir } from "node:os";

import path from "node:path";

import { promisify } from "node:util";

import { z } from "zod";

import type {
  GeneratedFiles
} from "@/lib/export-project";

const executeFile = promisify(execFile);

export const GitSettingsSchema = z.object({
  repository: z
    .string()
    .trim()
    .max(140)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/,
      "Enter a repository in owner/repository format."
    )
    .refine(
      (value) =>
        !value.includes("..") &&
        !value.endsWith(".git") &&
        !value.endsWith("."),
      "Enter the repository name without the .git suffix."
    ),

  authentication: z.enum(["ssh", "https"]),

  branch: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(
      /^[A-Za-z0-9][A-Za-z0-9._/-]*$/,
      "Enter a valid branch name."
    )
    .refine(
      (value) =>
        !value.includes("..") &&
        !value.includes("//") &&
        !value.includes("/.") &&
        !value.endsWith("/") &&
        !value.endsWith(".") &&
        !value.split("/").some(
          (part) => part.endsWith(".lock")
        ),
      "Invalid branch name."
    )
}).strict();

export type GitSettings = z.infer<
  typeof GitSettingsSchema
>;

export class GitServiceError extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message);
    this.name = "GitServiceError";
  }
}

function remoteUrl(settings: GitSettings) {
  if (settings.authentication === "ssh") {
    return `git@github.com:${settings.repository}.git`;
  }

  return `https://github.com/${settings.repository}.git`;
}

async function runGit(
  cwd: string,
  args: string[]
): Promise<string> {
  try {
    const { stdout } = await executeFile(
      "git",
      args,
      {
        cwd,

        shell: false,

        windowsHide: true,

        timeout: 60_000,

        maxBuffer: 4 * 1024 * 1024,

        env: {
          ...process.env,

          GIT_TERMINAL_PROMPT: "0",

          GCM_INTERACTIVE: "Never",

          GIT_SSH_COMMAND:
            "ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=15"
        }
      }
    );

    return stdout.trim();
  } catch (error) {
    const details = error as {
      code?: string | number;
      stderr?: string;
      killed?: boolean;
    };

    const stderr = details.stderr ?? "";

    if (details.code === "ENOENT") {
      throw new GitServiceError(
        "Git is not installed or is not available in PATH."
      );
    }

    if (details.killed) {
      throw new GitServiceError(
        "Git operation timed out. Check your network connection."
      );
    }

    if (
      /host key verification failed/i.test(stderr)
    ) {
      throw new GitServiceError(
        "GitHub SSH host verification is not configured. Verify GitHub's SSH fingerprint in your terminal first."
      );
    }

    if (
      /permission denied|authentication failed|could not read username/i.test(
        stderr
      )
    ) {
      throw new GitServiceError(
        "Git authentication failed. Configure SSH or Git Credential Manager."
      );
    }

    if (
      /repository not found|could not read from remote repository/i.test(
        stderr
      )
    ) {
      throw new GitServiceError(
        "Repository not found or access denied."
      );
    }

    if (
      /author identity unknown|please tell me who you are|unable to auto-detect email/i.test(
        stderr
      )
    ) {
      throw new GitServiceError(
        "Configure your Git user.name and user.email first."
      );
    }

    if (
      /non-fast-forward|fetch first|rejected.*stale/i.test(
        stderr
      )
    ) {
      throw new GitServiceError(
        "The repository changed during the push. Retry to use the latest version.",
        409
      );
    }

    if (
      /protected branch|repository rule violations/i.test(
        stderr
      )
    ) {
      throw new GitServiceError(
        "This branch is protected. Choose another branch."
      );
    }

    throw new GitServiceError(
      "Git operation failed. Verify repository access, branch settings and your local Git configuration."
    );
  }
}

async function temporaryWorkspace<T>(
  callback: (directory: string) => Promise<T>
): Promise<T> {
  const directory = await mkdtemp(
    path.join(tmpdir(), "zyntax-git-")
  );

  try {
    return await callback(directory);
  } finally {
    await rm(directory, {
      recursive: true,
      force: true
    });
  }
}

export async function testGitConnection(
  settings: GitSettings
) {
  return temporaryWorkspace(async (directory) => {
    await runGit(directory, ["--version"]);

    const result = await runGit(directory, [
      "ls-remote",
      "--heads",
      remoteUrl(settings),
      `refs/heads/${settings.branch}`
    ]);

    return {
      connected: true,

      branchExists: result.length > 0,

      message: result.length
        ? "Repository is readable and branch exists."
        : "Repository is readable. The selected branch does not exist yet."
    };
  });
}

export async function pushProjectToGitHub(
  projectId: string,
  files: GeneratedFiles,
  settings: GitSettings,
  commitMessage: string
) {
  return temporaryWorkspace(async (directory) => {
    const remote = remoteUrl(settings);

    const branchRef =
      `refs/heads/${settings.branch}`;

    const destination =
      `zyntax/${projectId}`;

    await runGit(directory, [
      "init",
      "--quiet"
    ]);

    await runGit(directory, [
      "remote",
      "add",
      "origin",
      remote
    ]);

    const remoteBranch = await runGit(directory, [
      "ls-remote",
      "--heads",
      "origin",
      branchRef
    ]);

    let previousCommit: string | null = null;

    if (remoteBranch) {
      await runGit(directory, [
        "fetch",
        "--depth=1",
        "--no-tags",
        "origin",
        branchRef
      ]);

      previousCommit = await runGit(directory, [
        "rev-parse",
        "FETCH_HEAD"
      ]);

      /*
       * Load the existing repository tree into the Git
       * index without checking out remote files.
       *
       * This preserves unrelated repository content.
       */
      await runGit(directory, [
        "read-tree",
        previousCommit
      ]);
    }

    const targetDirectory = path.join(
      directory,
      "zyntax",
      projectId
    );

    await mkdir(targetDirectory, {
      recursive: true
    });

    const generatedPaths: string[] = [];

    for (const [filename, content] of Object.entries(
      files
    )) {
      const fullPath = path.resolve(
        targetDirectory,
        filename
      );

      if (
        !fullPath.startsWith(
          targetDirectory + path.sep
        )
      ) {
        throw new GitServiceError(
          "Invalid generated file path."
        );
      }

      await mkdir(path.dirname(fullPath), {
        recursive: true
      });

      if (typeof content === "string") {
        await writeFile(fullPath, content, "utf8");
      } else {
        await writeFile(fullPath, content);
      }

      generatedPaths.push(
        `${destination}/${filename}`
      );
    }

    /*
     * Stage only the known, generated files.
     * Never stage unrelated repository content.
     */
    await runGit(directory, [
      "add",
      "--force",
      "--",
      ...generatedPaths
    ]);

    const tree = await runGit(directory, [
      "write-tree"
    ]);

    if (previousCommit) {
      const previousTree = await runGit(directory, [
        "rev-parse",
        `${previousCommit}^{tree}`
      ]);

      if (tree === previousTree) {
        return {
          pushed: false,

          commit: previousCommit,

          destination,

          message: "No changes to push."
        };
      }
    }

    const commitArgs = [
      "commit-tree",
      tree
    ];

    if (previousCommit) {
      commitArgs.push("-p", previousCommit);
    }

    commitArgs.push("-m", commitMessage);

    const commit = await runGit(
      directory,
      commitArgs
    );

    /*
     * Normal push only.
     * No --force, no --mirror, no repository deletion.
     */
    await runGit(directory, [
      "push",
      "origin",
      `${commit}:${branchRef}`
    ]);

    return {
      pushed: true,

      commit,

      destination,

      message: "Application pushed successfully."
    };
  });
}
