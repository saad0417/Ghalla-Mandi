// Vercel only learns which kind of page was opened. The rest of the address can hold the code of a password link,
// a searched name or CNIC, or which customer it was.
export const hidePrivate = (event) => ({ ...event, url: event.url.replace(/[?#].*$/s, "").replace(/[0-9a-f]{24}/g, "id") });
