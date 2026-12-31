// Contributors whose emails always become a story of their own (never a line in
// the Weekly Wrap), with their title unchanged. Joel, 31 Dec 2026. No imports, so
// the tests can load it.
const CONTRIBUTORS = [{ name: 'Trent Orwin', email: 'tjoharness@hotmail.com' }];

/**
 * The title a contributor gave their column (the email's subject, without "FW:"
 * and the "By …" at the end), or null when the email isn't theirs. Emails are
 * forwarded by staff, so the sender is the first "From:" that isn't our own.
 */
export function contributorTitle(subject: string | undefined, text: string): string | null {
  const from = [...text.matchAll(/^\W*From:\W*(.+)$/gim)].map((m) => m[1].toLowerCase()).find((f) => !f.includes('@harnesslink.com'));
  const who = from && CONTRIBUTORS.find((c) => from.includes(c.email));
  if (!who) return null;
  const title = (subject || '')
    .replace(/^\s*((fwd?|re)\s*:\s*)+/i, '')
    .replace(new RegExp(`[\\s\\-–|,]*["“”']?\\s*by\\s+${who.name}\\s*["“”']?\\s*$`, 'i'), '')
    .trim();
  return title.length > 8 ? title : null;
}
