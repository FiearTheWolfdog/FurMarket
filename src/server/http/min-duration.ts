// Makes `work` take at least `minimumMs`, whether it succeeds or throws, by waiting out whatever
// time is left. Used where two outcomes of the same request must not be told apart by how long
// they take (a new email address versus one that already has an account). This only helps while
// the real work stays under the minimum, so the minimum has to be re-measured on production
// hardware (see the security review in docs/SECURITY_AND_MODERATION.md).
export async function withMinimumDuration<T>(
  minimumMs: number,
  work: () => Promise<T>,
): Promise<T> {
  const started = performance.now();
  try {
    return await work();
  } finally {
    const remaining = minimumMs - (performance.now() - started);
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}
