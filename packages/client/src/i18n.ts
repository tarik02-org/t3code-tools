// Upstream's errors render their `msg()` text through gt-i18n, which throws until GT is set up;
// its apps set it up at startup, which a Node host has no equivalent of. initializeGT sets GT up
// before it awaits anything, and English, the source text, loads no catalog.
import { initializeGT } from "gt-i18n";

void initializeGT({ defaultLocale: "en" });
