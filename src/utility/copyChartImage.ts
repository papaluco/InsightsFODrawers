import { toBlob } from 'html-to-image';
import html2canvas from 'html2canvas';
import { CHART_CAPTURE_PADDING, THEME_COLORS } from '../constants';

interface CopyChartImageOptions {
  el: HTMLElement;
  darkMode: boolean;
  /** Called when the browser does not support ClipboardItem (older browsers) */
  fallback?: () => Promise<void>;
  /** Temporarily removes overflow-x clipping on scroll containers so all columns are captured */
  expandScrollContainers?: boolean;
  /** Label drawn at the bottom-right corner of the copied image (e.g. "Performance Trend - Meals Per Labor Hour") */
  title?: string;
  /** When true, shifts the title below the chart SVG into the padding area to avoid overlapping the Recharts Legend */
  titleBelowChart?: boolean;
}

/**
 * Captures an HTML element as a high-DPI PNG and writes it to the clipboard.
 * Falls back to `options.fallback` when the Clipboard API is unavailable.
 *
 * @returns true on success, false on failure
 */
export async function copyChartImage({
  el,
  darkMode,
  fallback,
  expandScrollContainers = false,
}: CopyChartImageOptions): Promise<boolean> {
  if (!navigator.clipboard || !window.ClipboardItem) {
    await fallback?.();
    return false;
  }

  const PIXEL_RATIO = 2;
  const bg = darkMode ? THEME_COLORS.DARK_BG : THEME_COLORS.LIGHT_BG;
  const { top, right, bottom, left } = CHART_CAPTURE_PADDING;

  // Temporarily expand overflow-x scroll containers so all columns render
  type SavedStyle = { el: HTMLElement; overflowX: string; width: string };
  const saved: SavedStyle[] = [];
  let captureW = el.offsetWidth;
  let captureH = el.offsetHeight;

  if (expandScrollContainers) {
    el.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach(scrollEl => {
      saved.push({ el: scrollEl, overflowX: scrollEl.style.overflowX, width: scrollEl.style.width });
      const fullWidth = scrollEl.scrollWidth;
      scrollEl.style.overflowX = 'visible';
      scrollEl.style.width = fullWidth + 'px';
      captureW = Math.max(captureW, fullWidth);
    });
    captureH = el.scrollHeight;
  }

  const chartBlob = await toBlob(el, {
    backgroundColor: bg,
    pixelRatio: PIXEL_RATIO,
    width: captureW,
    height: captureH,
    filter: (node) => !(node instanceof HTMLElement && node.dataset.captureIgnore === 'true'),
    style: { opacity: '1' },
  });

  // Restore scroll container styles immediately after capture
  saved.forEach(s => { s.el.style.overflowX = s.overflowX; s.el.style.width = s.width; });

  if (!chartBlob) return false;

  const img = new Image();
  const url = URL.createObjectURL(chartBlob);
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = reject;
    img.src = url;
  });
  URL.revokeObjectURL(url);

  const canvas = document.createElement('canvas');
  canvas.width  = (captureW + left + right)  * PIXEL_RATIO;
  canvas.height = (captureH + top  + bottom) * PIXEL_RATIO;

  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, left * PIXEL_RATIO, top * PIXEL_RATIO);

  const paddedBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(b => b ? resolve(b) : reject(new Error('canvas.toBlob failed')), 'image/png');
  });

  await navigator.clipboard.write([new ClipboardItem({ [paddedBlob.type]: paddedBlob })]);
  return true;
}

/**
 * The School Performance capture as a PNG blob (html2canvas, all overflow-x-auto columns
 * expanded, no extra padding). Shared by Copy Image and PNG downloads (Performance Comparison
 * trend, NXT-78455).
 */
export async function captureSchoolPerformanceImage(el: HTMLElement, darkMode: boolean): Promise<Blob> {
  const bg = darkMode ? THEME_COLORS.DARK_BG : THEME_COLORS.LIGHT_BG;

  type SavedStyle = { el: HTMLElement; overflowX: string; width: string };
  const saved: SavedStyle[] = [];
  let fullWidth = el.offsetWidth;

  el.querySelectorAll<HTMLElement>('.overflow-x-auto').forEach(scrollEl => {
    saved.push({ el: scrollEl, overflowX: scrollEl.style.overflowX, width: scrollEl.style.width });
    const sw = scrollEl.scrollWidth;
    scrollEl.style.overflowX = 'visible';
    scrollEl.style.width = sw + 'px';
    fullWidth = Math.max(fullWidth, sw);
  });

  const savedElWidth   = el.style.width;
  const savedElOpacity = el.style.opacity;
  el.style.width   = fullWidth + 'px';
  el.style.opacity = '1';

  const captureH = el.scrollHeight;

  const captured = await html2canvas(el, {
    scale: 2,
    backgroundColor: bg,
    useCORS: true,
    logging: false,
    width: fullWidth,
    height: captureH,
    windowWidth: fullWidth,
    windowHeight: captureH,
    ignoreElements: (node) => node instanceof HTMLElement && node.dataset.captureIgnore === 'true',
  });

  saved.forEach(s => { s.el.style.overflowX = s.overflowX; s.el.style.width = s.width; });
  el.style.width   = savedElWidth;
  el.style.opacity = savedElOpacity;

  return new Promise<Blob>((resolve, reject) => {
    captured.toBlob(b => b ? resolve(b) : reject(new Error('canvas.toBlob failed')), 'image/png');
  });
}

/**
 * Dedicated capture for the School Performance table.
 * Uses html2canvas (avoids html-to-image position:absolute rendering bug), expands all
 * overflow-x-auto columns, and produces a clean image with no extra padding.
 */
export async function copySchoolPerformanceImage({
  el,
  darkMode,
  fallback,
}: Omit<CopyChartImageOptions, 'expandScrollContainers'>): Promise<boolean> {
  if (!navigator.clipboard || !window.ClipboardItem) {
    await fallback?.();
    return false;
  }

  const blob = await captureSchoolPerformanceImage(el, darkMode);
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
  return true;
}

/**
 * html2canvas-based variant for charts that use percentage-height containers (e.g. Recharts
 * ResponsiveContainer). Fixes baseline issues on the legend layout safely inside the clone callback.
 */
export async function copyChartImageWithCanvas({
  el,
  darkMode,
  fallback,
  title,
  titleBelowChart = false,
}: Omit<CopyChartImageOptions, 'expandScrollContainers'>): Promise<boolean> {
  if (!navigator.clipboard || !window.ClipboardItem) {
    await fallback?.();
    return false;
  }

  const PIXEL_RATIO = 2;
  const bg = darkMode ? THEME_COLORS.DARK_BG : THEME_COLORS.LIGHT_BG;
  const { top, right, bottom, left } = CHART_CAPTURE_PADDING;
  const rect = el.getBoundingClientRect();

  const captured = await html2canvas(el, {
    scale: PIXEL_RATIO,
    backgroundColor: bg,
    useCORS: true,
    logging: false,
    width: rect.width,
    height: rect.height,
    windowWidth: document.documentElement.offsetWidth,
    windowHeight: document.documentElement.offsetHeight,
    ignoreElements: (node) => node instanceof HTMLElement && node.dataset.captureIgnore === 'true',
    // We target the cloned DOM right before capture to normalize Recharts layout engine alignments
    onclone: (clonedDocument) => {
      const legendItems = clonedDocument.querySelectorAll<HTMLElement>('.recharts-legend-item');
      legendItems.forEach(item => {
        item.style.display = 'inline-flex';
        item.style.alignItems = 'center';
        
        // Target nested inline SVGs or spans inside the legend item to preserve text layout baseline alignment
        const svgIcon = item.querySelector<SVGElement>('svg');
        if (svgIcon) {
          svgIcon.style.display = 'inline-block';
          svgIcon.style.verticalAlign = 'middle';
          svgIcon.style.marginTop = '14px';
        }
        
        const textNode = item.querySelector<HTMLElement>('.recharts-legend-item-text');
        if (textNode) {
          textNode.style.display = 'inline-block';
          textNode.style.verticalAlign = 'middle';
          textNode.style.lineHeight = '1';
        }
      });
    }
  });

  const paddedCanvas = document.createElement('canvas');
  paddedCanvas.width  = (rect.width  + left + right)  * PIXEL_RATIO;
  paddedCanvas.height = (rect.height + top  + bottom) * PIXEL_RATIO;

  const ctx = paddedCanvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, paddedCanvas.width, paddedCanvas.height);
  ctx.drawImage(captured, left * PIXEL_RATIO, top * PIXEL_RATIO);

  if (title) {
    const fontSize = 13 * PIXEL_RATIO;
    ctx.font = `bold ${fontSize}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = darkMode ? '#9ca3af' : '#6b7280';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    
    const titleY = titleBelowChart
      ? paddedCanvas.height - 12 * PIXEL_RATIO
      : (top + rect.height - 4) * PIXEL_RATIO;
    const titleX = paddedCanvas.width - (right + 30) * PIXEL_RATIO;
    ctx.fillText(title, titleX, titleY);
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    paddedCanvas.toBlob(b => b ? resolve(b) : reject(new Error('canvas.toBlob failed')), 'image/png');
  });

  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
  return true;
}