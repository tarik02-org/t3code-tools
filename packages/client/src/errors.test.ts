import { assert, describe, it } from "@effect/vitest";

import { translatableDetail } from "./errors.ts";

describe("errors", () => {
  it("renders translatable text in English without the host setting up i18n", () => {
    assert.strictEqual(translatableDetail("Connection failed.").detail, "Connection failed.");
  });
});
