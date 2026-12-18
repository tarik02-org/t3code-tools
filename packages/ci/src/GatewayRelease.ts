// The gateway is not on npm: a release is the GitHub release gateway-v<version>, made once
// changesets has versioned it, and its image, which release.yml builds while it is missing.

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";

import * as GitHub from "./GitHub.ts";
import * as Repository from "./Repository.ts";

export const releaseTag = (version: string): string => `gateway-v${version}`;

const ServerPackage = Schema.fromJsonString(Schema.Struct({ version: Schema.String }));

/** The version of the gateway server package in `server`, which the gateway's packages share. */
export const serverVersion = Effect.fn("GatewayRelease.serverVersion")(function* (server: string) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const { version } = yield* fs
    .readFileString(path.join(server, "package.json"))
    .pipe(Effect.flatMap(Schema.decodeEffect(ServerPackage)));
  return version;
});

/**
 * Releases `version` on `sha` unless it has a release already; true when this made it. GitHub
 * makes the tag at `sha` when there is none. Not marked latest: that stays the newest t3cli
 * release, which carries its binaries.
 */
export const release = Effect.fn("GatewayRelease.release")(function* (options: {
  readonly version: string;
  readonly sha: string;
}) {
  const github = yield* GitHub.GitHub;
  const tag = releaseTag(options.version);
  if (Option.isSome(yield* github.releaseByTag(tag))) {
    return false;
  }
  yield* github.createRelease(tag, {
    name: `gateway ${options.version}`,
    body: "",
    prerelease: false,
    target_commitish: options.sha,
    generate_release_notes: true,
    make_latest: "false",
  });
  return true;
});

/**
 * Whether the gateway image `:<version>` is pushed. Release builds it while it is not, so a
 * release whose image failed gets it on a rerun or the next master commit.
 */
export const imagePublished = Effect.fn("GatewayRelease.imagePublished")(function* (
  version: string,
) {
  const github = yield* GitHub.GitHub;
  const versions = yield* github.packageVersions(Repository.gatewayPackage(github.repository));
  return versions.some((candidate) => candidate.metadata.container.tags.includes(version));
});
