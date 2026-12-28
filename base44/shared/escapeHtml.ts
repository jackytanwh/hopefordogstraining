// Escapes untrusted values before they are interpolated into HTML (email bodies).
// Booking fields such as client_name, furkid_name, client_address and
// product_selections are free text supplied by the person booking, so they must
// never reach an email's HTML unescaped.
export function escapeHtml(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}