import "server-only";
import { logLevelSchema, parseEnv, skillPlaygroundUrlSchema } from "./env-schema";

export function getLogLevel() {
  return parseEnv("LOG_LEVEL", process.env.LOG_LEVEL, logLevelSchema);
}

export function getSkillPlaygroundUrl() {
  return parseEnv("SKILL_PLAYGROUND_URL", process.env.SKILL_PLAYGROUND_URL, skillPlaygroundUrlSchema);
}
