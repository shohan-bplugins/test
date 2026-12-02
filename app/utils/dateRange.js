/**
 * Date range filter for the media pickers.
 *
 * `range` is `{ since, until }` as YYYY-MM-DD strings (from CustomDatePicker),
 * both inclusive. A file's `createdAt` is an ISO timestamp in UTC; it is
 * compared by the merchant's LOCAL calendar day, so a video uploaded at
 * 03:00 local time on the 28th counts as "today" even where that is still
 * the 27th in UTC.
 */

function localDay(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function isInDateRange(createdAt, range) {
  if (!range?.since || !range?.until) return true; // no filter yet
  const day = localDay(createdAt);
  if (!day) return true; // undated items (e.g. linked cloud videos) stay visible
  return day >= range.since && day <= range.until;
}

/** Files (`{ node: { createdAt } }` edges) whose day falls in `range`. */
export function filterByDateRange(files, range) {
  if (!Array.isArray(files)) return [];
  if (!range?.since || !range?.until) return files;
  return files.filter((edge) => isInDateRange(edge?.node?.createdAt, range));
}
