/** Title Case for headings: every word starts with a capital letter. */
export const titleCase = (s: string) => s.replace(/(^|[\s\-–(/])([a-zà-ÿ])/g, (_m, a: string, b: string) => a + b.toUpperCase());
