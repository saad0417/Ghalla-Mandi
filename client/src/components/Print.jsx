import { useState } from "react";
import { useLanguage } from "../i18n/useLanguage.js";
import { today } from "../lib/format.js";
import { TextButton } from "./Button.jsx";
import { Logo } from "./Logo.jsx";

// A browser that cannot make the file itself opens the print window, where it can be saved as a PDF too
export function PrintLinks() {
    const { t } = useLanguage();
    const [isBusy, setBusy] = useState(false);

    const save = async () => {
        setBusy(true);
        try {
            await (await import("../lib/pdf.js")).savePdf();
        } catch {
            window.print();
        }
        setBusy(false);
    };

    return (
        <span className="flex flex-wrap justify-end gap-x-6 print:hidden">
            <TextButton onClick={() => window.print()}>{t.print}</TextButton>
            <TextButton disabled={isBusy} onClick={save}>{isBusy && <span className="spinner me-2" aria-hidden="true" />}{t.savePdf}</TextButton>
        </span>
    );
}

// Only on paper, above lists and reports
export function PrintTop() {
    return <p className="mb-6 hidden border-b border-ink pb-3 text-title print:block"><Logo /></p>;
}

const Line = ({ label, children, className = "" }) => (
    <div className={`flex items-baseline justify-between gap-6 py-1 ${className}`}>
        <dt className="shrink-0 text-second">{label}</dt>
        <dd className="min-w-0 text-end font-semibold wrap-break-word">{children}</dd>
    </div>
);

// The copy for the customer, like an old ticket. It takes the place of the page on paper and in a PDF.
// The shop's own notes and costs are left out on purpose.
export function Ticket({ kind, value, label, state, facts, parts, total }) {
    const { t, date } = useLanguage();

    return (
        <article className="ticket">
            <div className="ticket-paper">
                <header className="text-center">
                    <p className="text-[1.3rem]"><Logo /></p>
                    <p className="mt-2 text-second">{kind}</p>
                    <p className="mt-5 text-[2.6rem] leading-[1.1] font-bold">{value}</p>
                    <p className="mt-1.5">{label}</p>
                    {state && <p className="mt-3"><span className="inline-block rounded-box border-[1.5px] border-blue px-4 py-1 leading-snug font-semibold text-blue">{state}</span></p>}
                </header>
                <div className="ticket-tear" />
                <dl>{facts.filter(([, fact]) => fact).map(([name, fact]) => <Line key={name} label={name}>{fact}</Line>)}</dl>
                <dl className="mt-3 border-t border-line pt-3">
                    {parts.map(({ label: part, note, value: worth }, index) => (
                        <div key={index} className="flex justify-between gap-6 py-1 break-inside-avoid">
                            <dt className="min-w-0 wrap-break-word">{part}{note && <span className="block text-second">{note}</span>}</dt>
                            <dd className="shrink-0" dir="ltr">{worth}</dd>
                        </div>
                    ))}
                    {total.map(([name, amount], index) => <Line key={name} label={name} className={index || !parts.length ? "" : "mt-2 border-t border-ink pt-2.5"}>{amount}</Line>)}
                </dl>
                <div className="ticket-tear" />
                <footer className="break-inside-avoid text-center text-second">
                    <div className="mt-12 flex gap-10 *:flex-1 *:border-t *:border-edge *:pt-1.5">
                        <p>{t.printSign.shop}</p>
                        <p>{t.printSign.customer}</p>
                    </div>
                    <p className="mt-4">{t.printSign.printed(date(today()))}</p>
                </footer>
            </div>
        </article>
    );
}
