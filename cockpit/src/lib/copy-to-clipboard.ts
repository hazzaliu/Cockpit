/**
 * file://-safe clipboard copy. Tries execCommand first (works when navigator
 * clipboard is blocked, e.g. on file:// pages), then async clipboard API.
 * Returns true if copy succeeded.
 */
export async function copyText(
  text: string,
  sourceEl?: HTMLTextAreaElement | null,
): Promise<boolean> {
  // 1. Try execCommand on the source textarea (most reliable on file://)
  if (sourceEl) {
    try {
      sourceEl.focus();
      sourceEl.select();
      if (document.execCommand("copy")) return true;
    } catch {
      /* fall through */
    }
  }

  // 2. Try a hidden textarea + execCommand
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    if (ok) return true;
  } catch {
    /* fall through */
  }

  // 3. Async clipboard API
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }

  return false;
}
