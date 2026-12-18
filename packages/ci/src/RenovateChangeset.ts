// Renovate's updates of what ships in the gateway image (renovate.json labels them `changeset`)
// get a patch changeset, so merging one releases the image.

import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Path from "effect/Path";

export const fileName = (branch: string): string => `${branch.replaceAll("/", "-")}.md`;

/** A patch changeset of the gateway, summarized by the pull request's title without its prefix. */
export const content = (title: string): string => {
  const summary = title.replace(/^[a-z]+(\([^)]*\))?!?: /, "");
  return `---\n"@t3code-gateway/server": patch\n---\n\n${summary.charAt(0).toUpperCase()}${summary.slice(1)}\n`;
};

/** Writes the branch's changeset into `directory` unless it has one; true when this wrote it. */
export const write = Effect.fn("RenovateChangeset.write")(function* (options: {
  readonly directory: string;
  readonly branch: string;
  readonly title: string;
}) {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const file = path.join(options.directory, fileName(options.branch));
  if (yield* fs.exists(file)) {
    return false;
  }
  yield* fs.writeFileString(file, content(options.title));
  return true;
});
