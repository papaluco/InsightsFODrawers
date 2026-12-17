import { saveAs } from "file-saver";
import { captureSchoolPerformanceImage, copySchoolPerformanceImage } from "../../utility/copyChartImage";

/**
 * html2canvas measures text baselines with a 1×1 <img> placed inline next to sample text.
 * Tailwind's preflight makes every img `display: block`, which breaks that measurement and
 * draws captured text ~6px low (measured in Edge: badge labels touched the pill's bottom border).
 * Scoped to that 1×1 image and only for the capture, so page images are never affected.
 * TODO: move into utility/copyChartImage so Dashboard captures get the same fix (shared code;
 * kept local to Performance Comparison on purpose, NXT-78453).
 */
const withHtml2CanvasTextFix = async <T>(capture: () => Promise<T>): Promise<T> => {
  const style = document.createElement("style");
  style.textContent = 'img[width="1"][height="1"]{display:inline-block}';
  document.head.appendChild(style);
  try {
    return await capture();
  } finally {
    style.remove();
  }
};

/**
 * Copy Image for Performance Comparison capture layers (KPI Comparison NXT-78453, Site Drivers
 * NXT-78454): the Dashboard's School Performance capture plus the text-baseline fix.
 * Resolves false when the browser has no image clipboard.
 */
export const copyComparisonImage = (el: HTMLElement, darkMode: boolean): Promise<boolean> =>
  withHtml2CanvasTextFix(() => copySchoolPerformanceImage({ el, darkMode }));

/** Download PNG (Performance Trend, NXT-78455): the same capture as Copy Image, saved as a file. */
export const downloadComparisonImage = async (el: HTMLElement, darkMode: boolean, fileName: string): Promise<void> => {
  const blob = await withHtml2CanvasTextFix(() => captureSchoolPerformanceImage(el, darkMode));
  saveAs(blob, fileName);
};

/**
 * Page PDF (NXT-78456): the same capture as Copy Image, always in the light theme (the PDF is
 * white, like the Dashboard PDF), as a PNG data URL with its pixel size.
 */
export const captureComparisonPdfImage = async (
  el: HTMLElement,
): Promise<{ dataUrl: string; width: number; height: number }> => {
  const blob = await withHtml2CanvasTextFix(() => captureSchoolPerformanceImage(el, false));
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the capture"));
    reader.readAsDataURL(blob);
  });
  const { width, height } = await new Promise<{ width: number; height: number }>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not load the capture"));
    img.src = dataUrl;
  });
  return { dataUrl, width, height };
};

/** Waits until a Recharts chart inside `el` has drawn (capture layers mount it just before capture). */
export const waitForChart = async (el: HTMLElement) => {
  for (let i = 0; i < 20 && !el.querySelector(".recharts-surface"); i++) {
    await new Promise((r) => requestAnimationFrame(r));
  }
  await new Promise((r) => requestAnimationFrame(r));
};
