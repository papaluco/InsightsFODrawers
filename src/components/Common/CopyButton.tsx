import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy } from 'lucide-react';

// Shared theme-aware styling for copy icon buttons (CopyButton, CopyMenu trigger)
export const copyIconButtonClassName =
  'flex items-center justify-center w-9 h-9 rounded-lg border cursor-pointer transition-all group ' +
  'bg-white border-gray-200 hover:bg-gray-50 hover:shadow-sm ' +
  'dark:bg-gray-700 dark:border-gray-600 dark:hover:bg-gray-600 dark:hover:border-gray-500 ' +
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:focus-visible:ring-indigo-400 dark:focus-visible:ring-offset-gray-800 ' +
  'disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white disabled:hover:shadow-none dark:disabled:hover:bg-gray-700';

export const copyIconClassName =
  'w-4 h-4 transition-colors text-gray-500 group-hover:text-indigo-600 dark:text-gray-300 dark:group-hover:text-white';

interface CopyButtonProps {
  onCopy: () => Promise<void> | void;
  title?: string;
  disabled?: boolean;
}

export const CopyButton: React.FC<CopyButtonProps> = ({ onCopy, title = 'Copy to clipboard', disabled = false }) => {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const handleClick = async () => {
    await onCopy();
    setCopied(true);
    timerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <button
      onClick={handleClick}
      disabled={disabled}
      title={copied ? 'Copied!' : title}
      aria-label={copied ? 'Copied!' : title}
      className={copyIconButtonClassName}
    >
      {copied
        ? <Check className="w-4 h-4 text-green-500 dark:text-green-400 transition-colors" />
        : <Copy className={copyIconClassName} />
      }
    </button>
  );
};
