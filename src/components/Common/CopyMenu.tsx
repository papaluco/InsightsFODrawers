import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Database, Image, Loader2 } from 'lucide-react';
import { copyIconButtonClassName, copyIconClassName } from './CopyButton';

interface CopyMenuProps {
  onCopyData?: () => Promise<void> | void;
  onCopyImage?: () => Promise<void> | void;
  disabled?: boolean;
  /**
   * Escape closes the open menu and stops there (capture phase), so it doesn't also close an
   * enclosing overlay (Performance Comparison, NXT-78453). Off by default.
   */
  closeOnEscape?: boolean;
  /** Tooltip explaining why the menu is disabled (Performance Trend, NXT-78455). Optional. */
  disabledReason?: string;
  /**
   * Optional download items (e.g. CSVExpButton), listed under the copy options in the same menu,
   * headed "Available Exports" as in ExportMenu. Selecting one closes the menu. Optional.
   */
  children?: React.ReactNode;
}

export const CopyMenu: React.FC<CopyMenuProps> = ({
  onCopyData,
  onCopyImage,
  disabled = false,
  closeOnEscape = false,
  disabledReason,
  children,
}) => {
  const tooltip = disabled && disabledReason ? disabledReason : 'Copy to clipboard';
  const [isOpen, setIsOpen] = useState(false);
  const [copiedData, setCopiedData] = useState(false);
  const [copiedImage, setCopiedImage] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [isLoadingImage, setIsLoadingImage] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const dataTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imageTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!closeOnEscape || !isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.stopPropagation();
      setIsOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [closeOnEscape, isOpen]);

  useEffect(() => () => {
    if (dataTimerRef.current) clearTimeout(dataTimerRef.current);
    if (imageTimerRef.current) clearTimeout(imageTimerRef.current);
  }, []);

  const handleCopyData = async () => {
    setIsLoadingData(true);
    await onCopyData?.();
    setIsLoadingData(false);
    setCopiedData(true);
    dataTimerRef.current = setTimeout(() => {
      setCopiedData(false);
      setIsOpen(false);
    }, 1500);
  };

  const handleCopyImage = async () => {
    setIsLoadingImage(true);
    await new Promise(r => setTimeout(r, 80));
    await onCopyImage?.();
    setIsLoadingImage(false);
    setCopiedImage(true);
    imageTimerRef.current = setTimeout(() => {
      setCopiedImage(false);
      setIsOpen(false);
    }, 1500);
  };

  return (
    // A disabled button gets no hover events in some browsers, so the wrapper carries the reason too.
    <div className="relative inline-block" ref={menuRef} title={disabled && disabledReason ? disabledReason : undefined}>
      <button
        onClick={() => !disabled && !isLoadingData && !isLoadingImage && setIsOpen(!isOpen)}
        disabled={disabled}
        title={tooltip}
        aria-label="Copy to clipboard"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className={copyIconButtonClassName}
      >
        {(copiedData || copiedImage)
          ? <Check className="w-4 h-4 text-green-500 dark:text-green-400 transition-colors" />
          : <Copy className={copyIconClassName} />
        }
      </button>

      {isOpen && (
        <div className={`absolute right-0 mt-2 ${children ? 'w-64' : 'w-52'} rounded-xl bg-white dark:bg-gray-800 shadow-2xl ring-1 ring-black/5 dark:ring-gray-700 z-[100] overflow-hidden`}>
          <div className="bg-slate-50 dark:bg-gray-900/40 px-4 py-2 border-b border-slate-100 dark:border-gray-700">
            <p className="text-[10px] font-bold text-slate-400 dark:text-gray-400 uppercase tracking-widest">
              Copy Options
            </p>
          </div>

          <div className="p-1">
            {onCopyData && (
              <button
                onClick={handleCopyData}
                disabled={isLoadingData}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-indigo-50 dark:hover:bg-gray-700 transition-colors text-left disabled:cursor-wait"
              >
                <div className={`p-2 rounded-lg ${copiedData ? 'bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300'}`}>
                  {isLoadingData
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : copiedData
                    ? <Check className="w-4 h-4" />
                    : <Database className="w-4 h-4" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    {isLoadingData ? 'Copying...' : copiedData ? 'Copied to clipboard!' : 'Copy Data'}
                  </p>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-wide">Excel Friendly</p>
                </div>
              </button>
            )}

            {onCopyImage && (
              <button
                onClick={handleCopyImage}
                disabled={isLoadingImage}
                className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-indigo-50 dark:hover:bg-gray-700 transition-colors text-left disabled:cursor-wait"
              >
                <div className={`p-2 rounded-lg ${copiedImage ? 'bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400' : 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300'}`}>
                  {isLoadingImage
                    ? <Loader2 className="w-4 h-4 animate-spin" />
                    : copiedImage
                    ? <Check className="w-4 h-4" />
                    : <Image className="w-4 h-4" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                    {isLoadingImage ? 'Copying...' : copiedImage ? 'Copied to clipboard!' : 'Copy Image'}
                  </p>
                  <p className="text-[10px] text-gray-400 dark:text-gray-500 uppercase tracking-wide">PNG Clipboard</p>
                </div>
              </button>
            )}
          </div>

          {children && (
            <>
              <div className="bg-slate-50 dark:bg-gray-900/40 px-4 py-2 border-y border-slate-100 dark:border-gray-700">
                <p className="text-[10px] font-bold text-slate-400 dark:text-gray-400 uppercase tracking-widest">
                  Available Exports
                </p>
              </div>
              {/* Same short delay as ExportMenu, so a download starts before the menu unmounts. */}
              <div className="py-1" onClick={() => setTimeout(() => setIsOpen(false), 150)}>
                {children}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
