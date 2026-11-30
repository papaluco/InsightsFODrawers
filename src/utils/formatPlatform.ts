/**
 * Display names for platform identifiers.
 *
 * Platform values are stored and compared as identifiers ('SchoolCafe', 'PrimeroEdge'). Only the
 * text shown to users carries the product's real spelling, so always format at display time and
 * never compare against the formatted value.
 */
export const PLATFORM_LABELS: Record<string, string> = {
  SchoolCafe: 'SchoolCafé',
  PrimeroEdge: 'PrimeroEdge',
};

export function formatPlatform(platform: string | null | undefined): string {
  if (!platform) return '';
  return PLATFORM_LABELS[platform] ?? platform;
}
