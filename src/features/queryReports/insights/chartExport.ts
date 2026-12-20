// "Chart as image" (PNG) and the picture the "Chart as PDF" export embeds. Browser only: the chart's SVG is drawn onto a canvas,
// with its title above and its legend below (the legend is HTML in the chart library, so it is redrawn here). A number card is
// drawn directly. A table view has no picture (export its data instead).

import { SERIES_COLORS } from './chartFormat';

export interface ChartPicture {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

const FONT = '"Inter", "Segoe UI", Arial, sans-serif';

export function canExportChart(container: HTMLElement | null): boolean {
  if (!container) return false;
  const kind = container.dataset.chartKind;
  return kind === 'card' || (kind !== 'table' && !!container.querySelector('svg'));
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("The chart couldn't be drawn as a picture."));
    img.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture could not be made.'))), 'image/png'));
}

export async function chartPicture(container: HTMLElement, scale = 2): Promise<ChartPicture> {
  const kind = container.dataset.chartKind;
  const title = container.dataset.chartTitle ?? '';
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d')!;

  if (kind === 'card') {
    const w = 640;
    const h = 320;
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(title.toUpperCase(), w / 2, 100);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 88px ${FONT}`;
    ctx.fillText(container.dataset.chartValue || '—', w / 2, 200);
  } else {
    const svg = container.querySelector('svg')!;
    const box = svg.getBoundingClientRect();
    const clone = svg.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', String(box.width));
    clone.setAttribute('height', String(box.height));
    clone.setAttribute('font-family', FONT);
    const xml = new XMLSerializer().serializeToString(clone);
    const img = await loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`);
    const legend = (container.dataset.chartLegend ?? '').split('|').filter(Boolean);
    const pad = 20;
    const titleH = title ? 36 : 0;
    const legendH = legend.length ? 32 : 0;
    const w = Math.ceil(box.width) + pad * 2;
    const h = Math.ceil(box.height) + pad * 2 + titleH + legendH;
    canvas.width = w * scale;
    canvas.height = h * scale;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, w, h);
    if (title) {
      ctx.fillStyle = '#0F172A';
      ctx.font = `600 18px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.fillText(title, pad, pad + 18);
    }
    ctx.drawImage(img, pad, pad + titleH, box.width, box.height);
    if (legend.length) {
      ctx.font = `500 13px ${FONT}`;
      let x = pad;
      const y = h - pad - 4;
      legend.forEach((name, i) => {
        ctx.fillStyle = SERIES_COLORS[i % SERIES_COLORS.length];
        ctx.fillRect(x, y - 10, 12, 12);
        ctx.fillStyle = '#334155';
        ctx.textAlign = 'left';
        ctx.fillText(name, x + 18, y);
        x += 18 + ctx.measureText(name).width + 18;
      });
    }
  }
  const blob = await toBlob(canvas);
  return { blob, dataUrl: canvas.toDataURL('image/png'), width: canvas.width / scale, height: canvas.height / scale };
}
