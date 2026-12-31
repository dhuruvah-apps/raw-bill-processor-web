/** Only the values that are set: the API takes a missing parameter as "use the default". */
export function queryParams(values: Record<string, string | number | null>): Record<string, string | number> {
  const set: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(values)) {
    if (value !== null) {
      set[name] = value;
    }
  }
  return set;
}
