const PATCH_PATTERN = /^(\d+)\.(\d+)$/;

/**
 * Parche más reciente entre los dados ("3.8", "3.10"…), comparando mayor y menor como números.
 * Ignora lo que no tenga ese formato; null si no queda ninguno.
 */
export function latestPatch(patches: (string | null | undefined)[]): string | null {
  let latest: { text: string; major: number; minor: number } | null = null;
  for (const patch of patches) {
    if (typeof patch !== "string") continue;
    const text = patch.trim();
    const match = PATCH_PATTERN.exec(text);
    if (!match) continue;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    if (!latest || major > latest.major || (major === latest.major && minor > latest.minor)) {
      latest = { text, major, minor };
    }
  }
  return latest?.text ?? null;
}
