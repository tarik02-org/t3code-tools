import { assert, describe, it } from "@effect/vitest";

import * as RenovateChangeset from "../src/RenovateChangeset.ts";

describe("RenovateChangeset.fileName", () => {
  it("names the changeset after the branch", () => {
    assert.strictEqual(RenovateChangeset.fileName("renovate/node-26.x"), "renovate-node-26.x.md");
  });
});

describe("RenovateChangeset.content", () => {
  it("drops the conventional-commit prefix and capitalizes the summary", () => {
    assert.strictEqual(
      RenovateChangeset.content("fix(deps): update dependency undici to v8.15.0"),
      '---\n"@t3code-gateway/server": patch\n---\n\nUpdate dependency undici to v8.15.0\n',
    );
  });

  it("drops a prefix without a scope, and a breaking-change mark", () => {
    assert.strictEqual(
      RenovateChangeset.content("fix!: update node to v27"),
      '---\n"@t3code-gateway/server": patch\n---\n\nUpdate node to v27\n',
    );
  });

  it("keeps a title without a prefix", () => {
    assert.strictEqual(
      RenovateChangeset.content("Update bundled t3 code web stable"),
      '---\n"@t3code-gateway/server": patch\n---\n\nUpdate bundled t3 code web stable\n',
    );
  });
});
