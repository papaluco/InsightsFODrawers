import { useEffect, useRef, useState } from 'react';

const BLOCK_INTERVAL_MS = 50;

/**
 * Reveals pre-parsed HTML blocks one at a time on an interval (streaming feel).
 * When `instant` is true, returns the full HTML directly — no state, no empty flash,
 * no interval. Caller should pass instant=true for any content with tables or code blocks.
 */
export const useBlockStreaming = (
  blocks: string[],
  fullHtml: string,
  instant: boolean
): string => {
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const blockIndexRef = useRef(0);
  const [streamedHtml, setStreamedHtml] = useState('');

  useEffect(() => {
    // instant mode: fullHtml is returned directly below — no effect work needed.
    if (instant) return;

    blockIndexRef.current = 0;
    setStreamedHtml('');

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    if (blocks.length === 0) {
      setStreamedHtml(fullHtml);
      return undefined;
    }

    intervalRef.current = setInterval(() => {
      if (blockIndexRef.current < blocks.length) {
        setStreamedHtml((prev) => prev + (blocks[blockIndexRef.current] ?? ''));
        blockIndexRef.current += 1;
      } else if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    }, BLOCK_INTERVAL_MS);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [blocks, fullHtml, instant]);

  // Return fullHtml directly for instant mode — bypasses state entirely so the
  // first render already has all the content (no empty div → content flash).
  return instant ? fullHtml : streamedHtml;
};
