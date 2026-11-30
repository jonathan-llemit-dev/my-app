/**
 * Date formatting shared by the dashboard. Instances are created once at
 * module load: `Intl.DateTimeFormat` construction is the expensive part, and
 * formatting runs on every render of the sessions list.
 *
 * The locale is pinned to "en" so the output does not change with the server's
 * locale settings. The time zone is the server's, which is fine for a local
 * learning app; a multi-time-zone product would format in the browser or use a
 * fixed zone.
 */
const dateFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
});

const dateTimeFormatter = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function formatDate(ms: number): string {
  return dateFormatter.format(new Date(ms));
}

export function formatDateTime(ms: number): string {
  return dateTimeFormatter.format(new Date(ms));
}
