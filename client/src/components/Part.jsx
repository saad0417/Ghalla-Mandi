import { Link } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";

// One part of the settings: what it is at the start, the thing itself beside it. On a phone one is under the other.
export function Part({ title, text, action, children }) {
    return (
        <section className="border-t-[1.5px] border-edge py-7 computer:grid computer:grid-cols-[15rem_minmax(0,1fr)] computer:gap-14 computer:py-10">
            <div className="max-computer:mb-4">
                <h2 className="text-[1.375rem] leading-snug font-bold">{title}</h2>
                <p className="mt-1 text-second">{text}</p>
                {action && <div className="mt-4">{action}</div>}
            </div>
            <div className="min-w-0">{children}</div>
        </section>
    );
}

export function Lines({ children }) {
    return <ul className="computer:-mt-3.5">{children}</ul>;
}

// A person or a bank in columns: name, what it is, state. "Change" shows that the line can be pressed.
export function Line({ to, onClick, title, note, isOff }) {
    const { t } = useLanguage();
    const Box = to ? Link : onClick ? "button" : "div";
    const canChange = to || onClick;

    return (
        <li className="border-t border-line computer:first:border-t-0">
            <Box to={to} type={onClick && "button"} onClick={onClick} className={`flex w-full items-baseline justify-between gap-4 py-3.5 text-start ${canChange ? "group hover:bg-panel hover:shadow-[-12px_0_0_var(--color-panel),12px_0_0_var(--color-panel)]" : ""}`}>
                <span className="min-w-0 flex-1 computer:grid computer:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)_6rem] computer:items-baseline computer:gap-4">
                    <span className="block text-name font-semibold wrap-break-word"><bdi>{title}</bdi></span>
                    <span className="block wrap-break-word computer:text-name">{note}</span>
                    <span className="block font-semibold">{isOff && t.turnedOff}</span>
                </span>
                <span className="min-w-18 shrink-0 text-end font-semibold text-blue group-hover:underline computer:text-name">{canChange && t.change}</span>
            </Box>
        </li>
    );
}
