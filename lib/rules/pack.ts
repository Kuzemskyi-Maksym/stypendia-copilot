import raw from "@/rules/kpi-2026.json";
import { rulePackSchema } from "./schema";

/** The built-in rule pack. Parsing at import time means a broken pack fails the build, not the demo. */
export const kpi2026 = rulePackSchema.parse(raw);
