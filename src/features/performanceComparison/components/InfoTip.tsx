import React, { useId } from 'react';
import { Info } from 'lucide-react';

interface InfoTipProps {
  /** Text shown on hover or keyboard focus. */
  text?: string;
  /** Richer content instead of text (e.g. an icon legend). Keep it short and readable as text. */
  children?: React.ReactNode;
  /** Accessible name of the icon, e.g. "About materiality". */
  label: string;
  /** Where the text opens. Defaults to below; use above near the bottom of the screen (Goals selection bar). */
  placement?: 'below' | 'above';
  /** Which edge the text lines up with. Defaults to start; use end for icons near the right edge (Goals card header). */
  align?: 'start' | 'end';
}

/**
 * Small info icon whose explanation appears on hover or keyboard focus. The text is always in
 * the DOM (aria-describedby), so screen readers get it without hovering.
 */
export const InfoTip: React.FC<InfoTipProps> = ({ text, children, label, placement = 'below', align = 'start' }) => {
  const tooltipId = useId();
  return (
    <span
      tabIndex={0}
      role="img"
      aria-label={label}
      aria-describedby={tooltipId}
      className="group relative inline-flex rounded-full text-gray-400 hover:text-indigo-600 focus-visible:text-indigo-600 outline-none focus-visible:ring-2 focus-visible:ring-indigo-300"
    >
      <Info className="w-4 h-4" aria-hidden="true" />
      <span
        id={tooltipId}
        role="tooltip"
        className={`invisible group-hover:visible group-focus-visible:visible absolute ${align === 'end' ? 'right-0' : 'left-0'} ${placement === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'} z-30 w-80 max-w-[80vw] rounded-md bg-gray-900 px-3 py-2 text-xs font-normal normal-case tracking-normal leading-snug text-white shadow-lg`}
      >
        {children ?? text}
      </span>
    </span>
  );
};
