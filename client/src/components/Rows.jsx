import { Link, useSearchParams } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";

const wideClass = "computer:grid computer:min-h-14 computer:items-center computer:gap-4 computer:py-2";
const columns = {
    stock: "computer:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_13rem_9rem]",
    list: "computer:grid-cols-[7.5rem_minmax(0,1fr)_minmax(0,1.1fr)_8.5rem_9.5rem]",
    people: "computer:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_10rem_7rem]",
    ledger: "computer:grid-cols-[7.5rem_minmax(0,1fr)_6rem_10rem_13rem]"
};

// Who and what at the start, amount and state at the end. "wide" is one line per row on a computer.
export function Row({ to, onClick, date, title, note, end, state, isMarked, isOff, wide }) {
    const Box = to ? Link : onClick ? "button" : "div";
    const part = wide ? "computer:contents" : "";
    const crossed = isOff ? "font-medium text-second line-through" : "font-semibold";

    return (
        <li className="border-t border-line print:break-inside-avoid">
            <Box to={to} type={onClick && "button"} onClick={onClick} className={`flex w-full justify-between gap-4 py-3.5 text-start ${to || onClick ? "hover:bg-panel hover:shadow-[-12px_0_0_var(--color-panel),12px_0_0_var(--color-panel)]" : ""} ${wide ? `${wideClass} ${columns[wide]}` : ""}`}>
                {wide && date && <span className="hidden text-small text-second computer:block">{date}</span>}
                <span className={`min-w-0 ${part}`}>
                    <span className={`block text-name wrap-break-word ${crossed}`}><bdi>{title}</bdi></span>
                    <span className="block wrap-break-word text-second">
                        {date && <span className={`me-3 inline-block ${wide ? "computer:hidden" : ""}`}>{date}</span>}
                        {note && <span className="inline-block">{note}</span>}
                    </span>
                </span>
                <span className={`max-w-[56%] min-w-min shrink-0 text-end ${part}`}>
                    <span className={`block text-name text-end ${wide ? "computer:rtl:text-start" : ""} ${crossed}`}>{end}</span>
                    <span className={`block text-end ${isOff ? "text-second" : ""}`}>{isMarked ? <span className="mark">{state}</span> : state}</span>
                </span>
            </Box>
        </li>
    );
}

// heads are the names of the columns, over rows that are one line on a computer. A row already reads as a sentence, so screen readers skip them.
export function Rows({ wide, heads, children }) {
    return (
        <>
            {heads && (
                <div aria-hidden="true" className={`hidden gap-4 rounded-box bg-panel py-2 text-small font-bold text-ink shadow-[-12px_0_0_var(--color-panel),12px_0_0_var(--color-panel)] computer:grid print:rounded-none print:border-b print:border-edge print:shadow-none *:nth-last-2:text-end rtl:*:nth-last-2:text-start *:last:text-end ${columns[wide]}`}>
                    {heads.map((head) => <span key={head}>{head}</span>)}
                </div>
            )}
            <ul className={`border-b border-line ${heads ? "computer:*:first:border-t-0" : ""}`}>{children}</ul>
        </>
    );
}

// Label and value, thin lines between. Amounts are lined up at the end. With isWords the values start together, close to their labels.
// A label that is not only text needs a key as its third part.
export function Facts({ rows, isWords }) {
    const filled = rows.filter(([, value]) => value !== undefined && value !== null && value !== "" && value !== false);

    if (!filled.length) return null;

    return (
        <dl className={`border-b border-line ${isWords ? "" : "computer:max-w-140"}`}>
            {filled.map(([label, value, key = label]) => (
                <div key={key} className={`border-t border-line py-3 ${isWords ? "grid grid-cols-[2fr_3fr] gap-4 computer:grid-cols-[13rem_minmax(0,1fr)]" : "flex justify-between gap-6"}`}>
                    <dt className="text-second">{label}</dt>
                    <dd className={`min-w-0 font-semibold wrap-break-word ${isWords ? "" : "text-end"}`}>{value}</dd>
                </div>
            ))}
        </dl>
    );
}

export function Pager({ pagination: { currentPage, totalPages } }) {
    const { t } = useLanguage();
    const [params] = useSearchParams();

    if (totalPages < 2) return null;

    const pageLink = (page, text) => {
        const next = new URLSearchParams(params);
        next.set("page", page);
        return <Link to={`?${next}`} className="touch font-semibold text-blue hover:underline">{text}</Link>;
    };

    return (
        <nav aria-label={t.pages} className="flex items-center justify-between gap-4 pt-3 print:hidden">
            <span className="min-w-24">{currentPage > 1 && pageLink(currentPage - 1, t.previous)}</span>
            <span className="text-second">{t.pageOf({ page: currentPage, pages: totalPages })}</span>
            <span className="min-w-24 text-end">{currentPage < totalPages && pageLink(currentPage + 1, t.next)}</span>
        </nav>
    );
}
