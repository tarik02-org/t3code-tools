import "vite-plus/test/config";

import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as NodeCrypto from "@effect/platform-node/NodeCrypto";
import * as NodeServices from "@effect/platform-node/NodeServices";
import { assert, describe, it } from "@effect/vitest";
import { fromPartial } from "@total-typescript/shoehorn";
import type { OrchestrationProjectShell, ProjectMutation } from "@tarik02/t3code-client/contracts";

import { CliRuntime } from "../cli/runtime/service.ts";
import { T3CodeOrchestration, type Orchestration } from "../server/orchestration.ts";
import { makeProjectApplication } from "./projects.ts";

const existingProject: OrchestrationProjectShell = fromPartial({
  id: "proj-1",
  title: "repo",
  workspaceRoot: "/work/repo",
  scripts: [],
});

function makeTestLayer(input: { readonly onMutate: (mutation: ProjectMutation) => void }) {
  const orchestration = Layer.succeed(
    T3CodeOrchestration,
    fromPartial<Orchestration>({
      getShellSnapshot: () => Effect.succeed(fromPartial({ projects: [existingProject] })),
      mutateProject: (mutation: ProjectMutation) => {
        input.onMutate(mutation);
        if (mutation.type !== "project.create") {
          return Effect.die("unexpected mutation");
        }
        return Effect.succeed(
          fromPartial({
            id: mutation.projectId,
            title: mutation.title,
            workspaceRoot: mutation.workspaceRoot,
            scripts: [],
            deletedAt: null,
          }),
        );
      },
    }),
  );
  return Layer.mergeAll(
    orchestration,
    CliRuntime.layerTest({ cwd: "/work" }),
    NodeServices.layer,
    NodeCrypto.layer,
  );
}

describe("makeProjectApplication", () => {
  it.effect("returns the project already registered for the folder", () =>
    Effect.gen(function* () {
      const mutations: Array<ProjectMutation> = [];
      const app = yield* makeProjectApplication().pipe(
        Effect.provide(makeTestLayer({ onMutate: (mutation) => mutations.push(mutation) })),
      );

      const result = yield* app.addProject({ path: "repo/" });

      assert.deepStrictEqual(result, { project: existingProject, created: false });
      assert.deepStrictEqual(mutations, []);
    }),
  );

  it.effect("creates a project for an unregistered folder", () =>
    Effect.gen(function* () {
      const mutations: Array<ProjectMutation> = [];
      const app = yield* makeProjectApplication().pipe(
        Effect.provide(makeTestLayer({ onMutate: (mutation) => mutations.push(mutation) })),
      );

      const result = yield* app.addProject({ path: "other" });

      assert.isTrue(result.created);
      assert.equal(result.project.workspaceRoot, "/work/other");
      assert.equal(result.project.title, "other");
      assert.equal(mutations.length, 1);
    }),
  );
});
