/**
 * What "Watch it solved" says for each air conditioner call (text only until the owner approves the unit; then it is
 * recorded in his voice like the furnace's). Filled in once the AC's plans are final; until then the player builds
 * plain words from each plan.
 */
export const AC_WALK_WORDS: Readonly<Record<string, { readonly intro: string; readonly steps: readonly string[] }>> = {};
