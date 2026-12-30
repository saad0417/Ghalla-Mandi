import { Link, useSearchParams } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { useTabName } from "../lib/tabName.js";

// The name of the page, also shown in the browser tab
export function Title({ children, tab = children, back, end }) {
    const { t } = useLanguage();

    useTabName(tab);

    return (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 computer:mb-7">
            <h1 className="min-w-0 grow basis-1/2 text-title leading-tight font-bold wrap-break-word">{children}</h1>
            {back && <Link to={back} className="touch justify-end font-semibold text-blue hover:underline print:hidden">{t.back}</Link>}
            {end}
        </div>
    );
}

export function Section({ title, end, children, className = "" }) {
    return (
        <section className={`mt-9 ${className}`}>
            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-6 pb-2">
                <h2 className="text-name font-bold">{title}</h2>
                <span className="*:justify-end print:hidden has-[input]:max-computer:w-full">{end}</span>
            </div>
            {children}
        </section>
    );
}

// The two parts of a form: boxes, and one light panel with the result
export function TwoParts({ children, panel }) {
    return (
        <div className="computer:grid computer:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] computer:gap-14">
            <div className="min-w-0">{children}</div>
            <div className="min-w-0">
                <div className="rounded-panel bg-panel p-4.5 max-computer:mb-4 computer:sticky computer:top-22 computer:p-7">{panel}</div>
            </div>
        </div>
    );
}

// On a phone the main buttons stay at the bottom, near the thumb
export function Actions({ children, aboveMenu, isStacked }) {
    return (
        <div className={`fixed inset-x-0 z-10 flex gap-2.5 border-t border-line bg-page p-3 *:flex-1 max-computer:*:px-2 max-computer:*:text-body print:hidden computer:static computer:z-auto computer:border-0 computer:bg-transparent computer:p-0 ${isStacked ? "computer:flex-col-reverse computer:*:flex-none" : ""} ${aboveMenu ? "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]" : "bottom-0 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"}`}>
            {children}
        </div>
    );
}

// "show" chooses which part of the page is open, so it looks like tabs. Any other question is a small box with its answers.
const tabs = {
    box: "grow border-b border-line max-computer:basis-full",
    link: "-mb-px justify-center border-b-[3px] px-2 computer:px-3",
    chosen: "border-blue text-blue",
    other: "border-transparent text-second hover:text-blue"
};
const answers = {
    box: "divide-x divide-edge rounded-box outline -outline-offset-1 outline-edge",
    link: "justify-center px-3 first:rounded-s-box last:rounded-e-box",
    chosen: "bg-fill text-white",
    other: "text-second hover:bg-panel hover:text-blue"
};

// A filter is a link, so it is kept in the address and works with Back
export function Filters({ label, name, options }) {
    const [params] = useSearchParams();
    const current = params.get(name) ?? "";
    const look = name === "show" ? tabs : answers;

    const linkTo = (value) => {
        const next = new URLSearchParams(params);
        next.delete("page");
        if (value) next.set(name, value);
        else next.delete(name);
        return `?${next}`;
    };

    return (
        <nav aria-label={label} className={`flex flex-wrap print:hidden ${look.box}`}>
            {options.map(({ value, text }) => (
                <Link key={value} to={linkTo(value)} replace preventScrollReset aria-current={value === current || undefined} className={`touch font-semibold transition-colors duration-250 ${look.link} ${value === current ? look.chosen : look.other}`}>
                    {text}
                </Link>
            ))}
        </nav>
    );
}
