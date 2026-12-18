import * as Effect from "effect/Effect";
import * as Console from "effect/Console";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Command from "effect/cli/Command";
import * as Flag from "effect/cli/Flag";

import * as GatewayRelease from "./GatewayRelease.ts";
import * as GitHub from "./GitHub.ts";
import * as Nightly from "./Nightly.ts";
import * as PrRelease from "./PrRelease.ts";
import * as Registry from "./Registry.ts";
import * as RenovateChangeset from "./RenovateChangeset.ts";
import * as Sea from "./Sea.ts";

const seaBuild = Command.make(
  "build",
  {
    cli: Flag.String("cli").pipe(
      Flag.withDescription("The CLI package's directory (default: packages/cli)"),
      Flag.optional,
    ),
  },
  Effect.fnUntraced(function* ({ cli }) {
    const path = yield* Path.Path;
    // The CLI package, beside this one in packages/.
    const cliDir = Option.isSome(cli)
      ? path.resolve(cli.value)
      : path.resolve(import.meta.dirname, "../../cli");
    const executable = yield* Sea.buildExecutable(cliDir);
    yield* Console.log(`built ${executable}`);
  }),
).pipe(
  Command.withDescription(
    "Build t3cli as a single executable for this platform with the CLI's vite.sea.config.ts, and check that it runs",
  ),
);

const seaPack = Command.make(
  "pack",
  {
    from: Flag.String("from").pipe(
      Flag.withDescription("A directory with an exe-<asset> directory of executables per asset"),
    ),
    to: Flag.String("to").pipe(Flag.withDescription("Where the archives and SHA256SUMS go")),
  },
  Effect.fnUntraced(function* ({ from, to }) {
    const names = yield* Sea.packArchives(from, to);
    yield* Console.log(names.join("\n"));
  }),
).pipe(Command.withDescription("Pack built executables as release archives with a SHA256SUMS"));

const sea = Command.make("sea").pipe(
  Command.withDescription("t3cli as a single executable"),
  Command.withSubcommands([seaBuild, seaPack]),
);

const pullRequest = Flag.Int("pr").pipe(Flag.withDescription("The pull request's number"));

const prReleasePublish = Command.make(
  "publish",
  {
    pullRequest,
    sha: Flag.String("sha").pipe(Flag.withDescription("The commit the release is built from")),
    assets: Flag.String("assets").pipe(Flag.withDescription("A directory of files to attach")),
  },
  (options) => PrRelease.publish(options),
).pipe(Command.withDescription("Create or update the pull request's pre-release (pr-<number>)"));

const prReleaseRemove = Command.make("delete", { pullRequest }, (options) =>
  PrRelease.remove(options.pullRequest),
).pipe(
  Command.withDescription(
    "Delete the pull request's pre-release, its tag and its gateway images (:pr-<number>)",
  ),
);

const prRelease = Command.make("pr-release").pipe(
  Command.withDescription(
    "A pull request's pre-release; GITHUB_REPOSITORY and GH_TOKEN (contents: write, packages: write) come from the environment",
  ),
  Command.withSubcommands([prReleasePublish, prReleaseRemove]),
  // Built when a subcommand runs, so `--help` needs no token.
  Command.provide(GitHub.GitHubLive),
);

const keep = Flag.Int("keep").pipe(
  Flag.withDescription("How many of the newest nightlies stay"),
  Flag.withDefault(15),
);

const nightlyVersion = Command.make(
  "version",
  {
    cli: Flag.String("cli").pipe(
      Flag.withDescription("The CLI package's directory (default: packages/cli)"),
      Flag.optional,
    ),
  },
  Effect.fnUntraced(function* ({ cli }) {
    const path = yield* Path.Path;
    const cliDir = Option.isSome(cli)
      ? path.resolve(cli.value)
      : path.resolve(import.meta.dirname, "../../cli");
    yield* Console.log(yield* Nightly.cliVersion(cliDir));
  }),
).pipe(
  Command.withDescription(
    "Print the CLI's nightly version: changesets' snapshot version, or the next patch of a released one",
  ),
);

const nightlyPublish = Command.make(
  "publish",
  {
    sha: Flag.String("sha").pipe(Flag.withDescription("The commit the nightly is built from")),
    version: Flag.String("version").pipe(Flag.withDescription("The nightly version")),
    assets: Flag.String("assets").pipe(Flag.withDescription("A directory of files to attach")),
  },
  (options) => Nightly.publish(options),
).pipe(
  Command.withDescription("Publish the pre-release t3code-cli@<version> of a commit"),
  Command.provide(GitHub.GitHubLive),
);

const nightlyPrune = Command.make("prune", { keep }, (options) =>
  Nightly.pruneReleases(options.keep),
).pipe(
  Command.withDescription("Delete the nightly pre-releases, and their tags, but the newest"),
  Command.provide(GitHub.GitHubLive),
);

const nightlyPruneImages = Command.make("prune-images", { keep }, (options) =>
  Nightly.pruneImages(options.keep),
).pipe(
  Command.withDescription(
    "Delete the gateway's nightly images (:nightly, :nightly-<commit>) but the newest, with their platform images",
  ),
  Command.provide(Layer.mergeAll(GitHub.GitHubLive, Registry.RegistryLive)),
);

const nightlyImageVersion = Command.make(
  "image-version",
  { sha: Flag.String("sha").pipe(Flag.withDescription("The commit the image is built from")) },
  ({ sha }) => Console.log(Nightly.imageVersion(sha)),
).pipe(Command.withDescription("Print the gateway's nightly image tag of a commit"));

const nightly = Command.make("nightly").pipe(
  Command.withDescription(
    "Nightlies of master; GITHUB_REPOSITORY and GH_TOKEN (contents: write, packages: write) come from the environment",
  ),
  Command.withSubcommands([
    nightlyVersion,
    nightlyImageVersion,
    nightlyPublish,
    nightlyPrune,
    nightlyPruneImages,
  ]),
);

const gatewayRelease = Command.make(
  "release",
  {
    server: Flag.String("server").pipe(
      Flag.withDescription(
        "The gateway server package's directory (default: packages/gateway/server)",
      ),
      Flag.optional,
    ),
    sha: Flag.String("sha").pipe(Flag.withDescription("The commit to release")),
  },
  Effect.fnUntraced(function* ({ server, sha }) {
    const path = yield* Path.Path;
    const serverDir = Option.isSome(server)
      ? path.resolve(server.value)
      : path.resolve(import.meta.dirname, "../../gateway/server");
    const version = yield* GatewayRelease.serverVersion(serverDir);
    const released = yield* GatewayRelease.release({ version, sha });
    // Step outputs: `>> "$GITHUB_OUTPUT"`.
    yield* Console.log(`version=${version}\nreleased=${released}`);
  }),
).pipe(
  Command.withDescription(
    "Make the GitHub release gateway-v<version> of the gateway's version unless it exists, and print version= and released= (true when this made it)",
  ),
  Command.provide(GitHub.GitHubLive),
);

const gatewayImagePublished = Command.make(
  "image-published",
  { version: Flag.String("version").pipe(Flag.withDescription("The gateway's version")) },
  Effect.fnUntraced(function* ({ version }) {
    // A step output: `>> "$GITHUB_OUTPUT"`.
    yield* Console.log(`published=${yield* GatewayRelease.imagePublished(version)}`);
  }),
).pipe(
  Command.withDescription("Print published= (true when the gateway image :<version> is pushed)"),
  Command.provide(GitHub.GitHubLive),
);

const gateway = Command.make("gateway").pipe(
  Command.withDescription(
    "The gateway's releases; GITHUB_REPOSITORY and GH_TOKEN (contents: write for release, packages: read for image-published) come from the environment",
  ),
  Command.withSubcommands([gatewayRelease, gatewayImagePublished]),
);

const changesetRenovate = Command.make(
  "renovate",
  {
    directory: Flag.String("directory").pipe(
      Flag.withDescription("The changesets' directory (default: .changeset)"),
      Flag.withDefault(".changeset"),
    ),
    branch: Flag.String("branch").pipe(Flag.withDescription("The update's branch")),
    title: Flag.String("title").pipe(Flag.withDescription("The update's pull request title")),
  },
  Effect.fnUntraced(function* (options) {
    const created = yield* RenovateChangeset.write(options);
    yield* Console.log(`created=${created}`);
  }),
).pipe(
  Command.withDescription(
    "Write a gateway patch changeset for a Renovate update unless its branch has one, and print created=",
  ),
);

const changeset = Command.make("changeset").pipe(
  Command.withDescription("Changesets the workflows write"),
  Command.withSubcommands([changesetRenovate]),
);

export const command = Command.make("ci").pipe(
  Command.withDescription("The tools this repository's GitHub workflows run"),
  Command.withSubcommands([sea, prRelease, nightly, gateway, changeset]),
);
