import { useLayoutEffect, useRef } from "react";

// The menu as index tabs. A second row of the same words lies on top in the colours of the open tab,
// and only the open one is cut out of it, so the tab and its colours slide together.
export function Tabs({ label, words, at, children }) {
    const row = useRef(null);
    const open = useRef(null);

    useLayoutEffect(() => {
        const place = () => {
            const tab = row.current.children[at];
            if (!tab) return;
            const end = row.current.offsetWidth - tab.offsetLeft - tab.offsetWidth;
            open.current.style.clipPath = `inset(0 ${end}px 0 ${tab.offsetLeft}px round 10px 10px 0 0)`;
        };

        place();
        // The words change their width with the language and when the font arrives
        const watcher = new ResizeObserver(place);
        watcher.observe(row.current);
        return () => watcher.disconnect();
    }, [at]);

    return (
        <nav aria-label={label} className="relative hidden self-end computer:block">
            <div ref={row} className="relative flex gap-1">{children}</div>
            <div ref={open} aria-hidden="true" className={`tabs-open ${at < 0 ? "opacity-0" : ""}`}>
                {words.map((word) => <span key={word} className="tab">{word}</span>)}
            </div>
        </nav>
    );
}
