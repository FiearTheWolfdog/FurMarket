// Reads only the named string fields from a submitted form. React adds hidden $ACTION_* fields to
// every form, and a client can send anything, so unnamed fields are ignored. A Server Action can
// be called with arguments that are not a form at all; that reads as an empty form, which then
// fails validation like any other empty submission instead of crashing.
export function readForm(
  formData: unknown,
  keys: readonly string[],
): Record<string, string | undefined> {
  const values: Record<string, string | undefined> = {};
  if (!(formData instanceof FormData)) return values;

  for (const key of keys) {
    const value = formData.get(key);
    if (typeof value === "string") values[key] = value;
  }
  return values;
}
