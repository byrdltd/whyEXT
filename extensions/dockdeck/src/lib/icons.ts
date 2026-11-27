const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvg(paths: Array<{ tag: 'path' | 'polygon' | 'rect' | 'line' | 'polyline'; attrs: Record<string, string> }>): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '16');
  svg.setAttribute('height', '16');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  for (const item of paths) {
    const el = document.createElementNS(SVG_NS, item.tag);
    for (const [k, v] of Object.entries(item.attrs)) {
      el.setAttribute(k, v);
    }
    svg.appendChild(el);
  }
  return svg;
}

export function createPlayIcon(): SVGSVGElement {
  return createSvg([
    {
      tag: 'polygon',
      attrs: { points: '6 4 20 12 6 20 6 4', fill: 'currentColor', stroke: 'none' },
    },
  ]);
}

export function createPauseIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'rect', attrs: { x: '6', y: '4', width: '4', height: '16', rx: '1', fill: 'currentColor', stroke: 'none' } },
    { tag: 'rect', attrs: { x: '14', y: '4', width: '4', height: '16', rx: '1', fill: 'currentColor', stroke: 'none' } },
  ]);
}

export function createVolumeOnIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'polygon', attrs: { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' } },
    { tag: 'path', attrs: { d: 'M15.54 8.46a5 5 0 0 1 0 7.07' } },
    { tag: 'path', attrs: { d: 'M19.07 4.93a10 10 0 0 1 0 14.14' } },
  ]);
}

export function createVolumeMutedIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'polygon', attrs: { points: '11 5 6 9 2 9 2 15 6 15 11 19 11 5' } },
    { tag: 'line', attrs: { x1: '23', y1: '9', x2: '17', y2: '15' } },
    { tag: 'line', attrs: { x1: '17', y1: '9', x2: '23', y2: '15' } },
  ]);
}

export function createDownloadIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'path', attrs: { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' } },
    { tag: 'polyline', attrs: { points: '7 10 12 15 17 10' } },
    { tag: 'line', attrs: { x1: '12', y1: '15', x2: '12', y2: '3' } },
  ]);
}

export function createOpenTabIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'path', attrs: { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' } },
    { tag: 'polyline', attrs: { points: '15 3 21 3 21 9' } },
    { tag: 'line', attrs: { x1: '10', y1: '14', x2: '21', y2: '3' } },
  ]);
}

export function createCheckIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'polyline', attrs: { points: '20 6 9 17 4 12' } },
  ]);
}

export function createGridIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'rect', attrs: { x: '3', y: '3', width: '7', height: '7', rx: '1.2' } },
    { tag: 'rect', attrs: { x: '14', y: '3', width: '7', height: '7', rx: '1.2' } },
    { tag: 'rect', attrs: { x: '3', y: '14', width: '7', height: '7', rx: '1.2' } },
    { tag: 'rect', attrs: { x: '14', y: '14', width: '7', height: '7', rx: '1.2' } },
  ]);
}

export function createCloseIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'line', attrs: { x1: '18', y1: '6', x2: '6', y2: '18' } },
    { tag: 'line', attrs: { x1: '6', y1: '6', x2: '18', y2: '18' } },
  ]);
}

export function createChevronLeftIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'polyline', attrs: { points: '15 18 9 12 15 6' } },
  ]);
}

export function createChevronRightIcon(): SVGSVGElement {
  return createSvg([
    { tag: 'polyline', attrs: { points: '9 18 15 12 9 6' } },
  ]);
}

export function setButtonIcon(button: HTMLButtonElement, icon: SVGSVGElement): void {
  button.replaceChildren(icon);
}
