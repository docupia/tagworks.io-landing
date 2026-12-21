/** Text written without spaces (Japanese, Chinese) comes back in two-character chunks, to be set flush. */
export const hasSpaces = (line: string) => /\s/.test(line.trim());

/** Words for a heading: by spaces, or two characters at a time for languages written without them. */
export function splitWords(line: string) {
  if (/\s/.test(line.trim())) return line.trim().split(/\s+/);
  const chars = Array.from(line.trim());
  const out: string[] = [];
  for (let i = 0; i < chars.length; i += 2) out.push(chars.slice(i, i + 2).join(""));
  return out;
}
