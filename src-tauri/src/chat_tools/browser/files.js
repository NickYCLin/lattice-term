async ({ index, url, action, expected, upload, limit }) => {
  const element = document.querySelectorAll('a,button,input,textarea,select')[index];
  if (location.href !== url || !element) return null;
  if (action === 'upload') {
    if (!(element instanceof HTMLInputElement) || element.type !== 'file' ||
        element.disabled || element.webkitdirectory || element.files.length) return null;
    if (!expected) return url;
    if (!upload || expected.link !== url) return null;
    const bytes = Uint8Array.from(atob(upload.data), character => character.charCodeAt(0));
    const transfer = new DataTransfer();
    transfer.items.add(new File([bytes], upload.name, { type: upload.kind }));
    element.files = transfer.files;
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }
  if (!(element instanceof HTMLAnchorElement) || !element.hasAttribute('href')) return null;
  const link = new URL(element.href);
  if (link.origin !== location.origin || !['http:', 'https:'].includes(link.protocol)) return null;
  if (!expected) return link.href;
  if (link.href !== expected.link) return null;
  const response = await fetch(link.href, { mode: 'same-origin', redirect: 'error', signal: AbortSignal.timeout(8000) });
  if (!response.ok || !response.body) return null;
  const reader = response.body.getReader();
  let binary = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (binary.length + value.length > limit) {
      await reader.cancel();
      return null;
    }
    for (let offset = 0; offset < value.length; offset += 8192) {
      binary += String.fromCharCode(...value.subarray(offset, offset + 8192));
    }
  }
  return location.href === url && element.href === expected.link ? btoa(binary) : null;
}
