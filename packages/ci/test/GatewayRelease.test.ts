import { assert, describe, it } from "@effect/vitest";
import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";

import * as GatewayRelease from "../src/GatewayRelease.ts";
import * as GitHub from "../src/GitHub.ts";
import type { Release, ReleaseFields } from "../src/GitHub.ts";

const unused = () => Effect.die("not used by GatewayRelease.release");

const existing: Release = {
  id: 7,
  tag_name: "gateway-v0.8.1",
  html_url: "",
  prerelease: false,
  created_at: DateTime.makeUnsafe("2026-12-08T09:00:00Z"),
  upload_url: "",
  assets: [],
};

const fakeGitHub = (releases: ReadonlyArray<Release>, created: Array<[string, ReleaseFields]>) =>
  GitHub.GitHub.of({
    repository: { owner: "acme", name: "tools" },
    packageVersions: unused,
    deletePackageVersion: unused,
    releaseByTag: (tag) =>
      Effect.succeed(Option.fromUndefinedOr(releases.find((release) => release.tag_name === tag))),
    releases: unused(),
    createRelease: (tag, fields) =>
      Effect.sync(() => {
        created.push([tag, fields]);
        return { ...existing, tag_name: tag };
      }),
    updateRelease: unused,
    deleteRelease: unused,
    uploadAsset: unused,
    deleteAsset: unused,
    setTag: unused,
    deleteTag: unused,
  });

describe("GatewayRelease.release", () => {
  it.effect("releases a version that has no release yet, on the commit, not as the latest", () =>
    Effect.gen(function* () {
      const created: Array<[string, ReleaseFields]> = [];
      const released = yield* GatewayRelease.release({ version: "0.8.2", sha: "abc123" }).pipe(
        Effect.provideService(GitHub.GitHub, fakeGitHub([existing], created)),
      );
      assert.isTrue(released);
      assert.deepStrictEqual(created, [
        [
          "gateway-v0.8.2",
          {
            name: "gateway 0.8.2",
            body: "",
            prerelease: false,
            target_commitish: "abc123",
            generate_release_notes: true,
            make_latest: "false",
          },
        ],
      ]);
    }),
  );

  it.effect("leaves a version that is already released", () =>
    Effect.gen(function* () {
      const created: Array<[string, ReleaseFields]> = [];
      const released = yield* GatewayRelease.release({ version: "0.8.1", sha: "abc123" }).pipe(
        Effect.provideService(GitHub.GitHub, fakeGitHub([existing], created)),
      );
      assert.isFalse(released);
      assert.deepStrictEqual(created, []);
    }),
  );
});
