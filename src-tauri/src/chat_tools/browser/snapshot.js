(() => {
  const viewport = { width: innerWidth, height: innerHeight };
  function bounds(element) {
    const { x, y, width, height } = element.getBoundingClientRect();
    return { x, y, width, height };
  }
  function describe(surface) {
    const rect = bounds(surface);
    const left = Math.max(0, rect.x);
    const top = Math.max(0, rect.y);
    const right = Math.min(viewport.width, rect.x + rect.width);
    const bottom = Math.min(viewport.height, rect.y + rect.height);
    const inView = right > left && bottom > top;
    const center = inView ? { x: (left + right) / 2, y: (top + bottom) / 2 } : null;
    return {
      tag: surface.tagName, ...rect,
      pixelWidth: surface.videoWidth ?? surface.width,
      pixelHeight: surface.videoHeight ?? surface.height,
      readyState: surface.readyState, paused: surface.paused,
      active: document.activeElement === surface,
      viewportCenter: center,
      centerHit: center ? document.elementFromPoint(center.x, center.y) === surface : false,
    };
  }
  return JSON.stringify({
    title: document.title, url: location.href, viewport,
    visibility: document.visibilityState, focused: document.hasFocus(), activeTag: document.activeElement?.tagName,
    surfaces: [...document.querySelectorAll('canvas,video,iframe')].slice(0, 32).map(describe),
    text: document.body?.innerText?.slice(0, 32000),
    elements: [...document.querySelectorAll('a,button,input,textarea,select')].slice(0, 200).map(element => ({
      tag: element.tagName, text: element.innerText?.slice(0, 160), label: element.getAttribute('aria-label'),
      type: element.getAttribute('type'), rect: bounds(element),
    })),
  });
})()
