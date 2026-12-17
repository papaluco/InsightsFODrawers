import { X } from "lucide-react";
import React from "react";
import { FormulaIcon } from "./utils";

export const TooltipContent = ({
    anchorRef,
    onClose,
    darkMode,
    metrics
}: {
    anchorRef: React.RefObject<HTMLDivElement>;
    onClose: () => void;
    darkMode: boolean;
    metrics: any;
}) => {
    const popupRef = React.useRef<HTMLDivElement | null>(null);
    const total = metrics ? ((metrics.carryOverInPortion || 0) + (metrics.producedPortion || 0) - (metrics.carryoverPortion || 0)) : 0;

    const [position, setPosition] = React.useState<{
        top: number;
        left: number;
    } | null>(null);

    // Position calculation (no flash)
    React.useLayoutEffect(() => {
        if (!anchorRef.current) return;

        const rect = anchorRef.current.getBoundingClientRect();

        setPosition({
            top: rect.bottom + 8,
            left: rect.left,
        });
    }, [anchorRef]);

    // Outside click handler
    React.useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            const target = event.target as Node;

            if (
                popupRef.current &&
                !popupRef.current.contains(target) &&
                anchorRef.current &&
                !anchorRef.current.contains(target)
            ) {
                onClose();
            }
        };

        document.addEventListener("mousedown", handleClickOutside);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [anchorRef, onClose]);

    if (!position) return null;

    return (
        <div
            style={{
                position: "fixed",
                top: position.top,
                left: position.left,
                zIndex: 99999,
            }}
        >
            
            <div
                ref={popupRef}
                className={`w-auto rounded-lg shadow-xl border ${darkMode
                    ? "bg-gray-800 border-gray-700 text-gray-200"
                    : "bg-white border-gray-200 text-gray-800"
                    }`}
            >
                
                <div className="border-b border-gray-200 p-3 dark:border-gray-700">
                    <div className="flex items-center justify-between font-semibold text-m">
                        <div>{FormulaIcon(20, 20, "#4338CA", darkMode)}</div>Produced Calculations based on Carryover
                        <X onClick={onClose} className={`cursor-pointer ${darkMode ? 'text-gray-300' : 'text-gray-400'}`} />
                    </div>
                </div>
                <div className="p-3">
                    <div className="text-sm font-semibold leading-relaxed">
                        Produced numbers have been affected by carryovers
                    </div>
                    <div className="text-sm leading-relaxed pt-2">
                        Produced = Carryover in + Actual Produced - Carryover out
                       {metrics && <div>{`${total.toLocaleString()} = ${metrics.carryOverInPortion.toLocaleString()} + ${metrics.producedPortion.toLocaleString()} - ${metrics.carryoverPortion.toLocaleString()}`}</div>}
                    </div>
                </div>
            </div>
        </div>
    );
};