// Upstream's markdownLinks narrows on mdast's `inlineMath`, a node type that only exists once
// remark-math's augmentation is in the program; upstream gets it from files hosts never import.
// A type-only import adds it without pulling remark-math into the runtime bundle.
// oxlint-disable-next-line unicorn/require-module-specifiers
import type {} from "@t3tools/shared/markdownMath";

import "./i18n.ts";

export * from "@t3tools/client-runtime/connection";
