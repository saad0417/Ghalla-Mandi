import { useLayoutEffect, useRef } from "react";
import { useLanguage } from "../i18n/useLanguage.js";
import { fadeIn } from "../lib/motion.js";
import { problemWords } from "../lib/problems.js";
import { Message } from "./Message.jsx";

// Same height as the real rows, so nothing moves when they arrive. isWide is one line per row on a computer, under the names of the columns.
export function LoadingRows({ count = 6, isWide }) {
    const { t } = useLanguage();

    return (
        <div role="status" className={`appear-late ${isWide ? "computer:pt-8" : ""}`}>
            <span className="sr-only">{t.loading}</span>
            {Array.from({ length: count }, (_, index) => (
                <div key={index} aria-hidden="true" className={`flex justify-between gap-4 border-t border-line py-3.5 ${isWide ? "computer:min-h-14 computer:items-center computer:py-2 computer:[&>div>:last-child]:hidden" : ""}`}>
                    <div className="flex-1">
                        <div className="flex h-[1lh] items-center text-name"><span className={`skeleton h-4 ${index % 2 ? "w-2/5" : "w-3/5"} max-w-60`} /></div>
                        <div className="flex h-[1lh] items-center"><span className="skeleton h-3.5 w-4/5 max-w-72" /></div>
                    </div>
                    <div>
                        <div className="flex h-[1lh] items-center text-name"><span className="skeleton h-4 w-24" /></div>
                        <div className="flex h-[1lh] items-center justify-end"><span className="skeleton h-3.5 w-16" /></div>
                    </div>
                </div>
            ))}
        </div>
    );
}

// One customer, receipt, payment or loan
export function LoadingPage() {
    return (
        <div>
            <div aria-hidden="true" className="appear-late">
                <span className="skeleton h-8 w-3/5 max-w-80" />
                <span className="skeleton mt-4 h-5 w-2/5 max-w-60" />
                <span className="skeleton mt-8 mb-8 h-32 w-full rounded-panel" />
            </div>
            <LoadingRows count={4} />
        </div>
    );
}

export function LoadingBoxes({ count = 4 }) {
    const { t } = useLanguage();

    return (
        <div role="status" className="appear-late">
            <span className="sr-only">{t.loading}</span>
            {Array.from({ length: count }, (_, index) => (
                <div key={index} aria-hidden="true">
                    <div className="mb-1.5 flex h-[1lh] items-center"><span className="skeleton h-4 w-32" /></div>
                    <span className="skeleton h-13 w-full rounded-box" />
                    <div className="h-10" />
                </div>
            ))}
        </div>
    );
}

// Shows the loading shape, then the problem with "Try again", or the data.
// While a new page, search or filter is fetched, the old rows go pale under a moving line.
export function Loaded({ from: { data, error, isPending, isPlaceholderData, refetch }, loading = <LoadingRows />, children }) {
    const { t } = useLanguage();
    const box = useRef(null);
    const isWaiting = isPending || Boolean(isPlaceholderData);
    const wasWaiting = useRef(isWaiting);

    // What was fetched fades in. What was already known is there at once.
    useLayoutEffect(() => {
        if (wasWaiting.current && !isWaiting) fadeIn(box.current);
        wasWaiting.current = isWaiting;
    }, [isWaiting]);

    if (data !== undefined) {
        return (
            <div className="relative" aria-busy={isPlaceholderData}>
                {isPlaceholderData && <span className="list-bar appear-late" />}
                <div ref={box} className={isPlaceholderData ? "opacity-50 transition-opacity delay-150" : ""}>{children(data)}</div>
            </div>
        );
    }
    if (isPending) return loading;

    return <Message level="h2" title={problemWords(t, error)} action={t.tryAgain} onAction={refetch} />;
}
