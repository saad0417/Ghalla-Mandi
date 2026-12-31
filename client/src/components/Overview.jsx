import { useState } from "react";
import { useSearchParams } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData } from "../lib/data.js";
import { money, signed } from "../lib/format.js";
import { TextButton } from "./Button.jsx";
import { Loaded } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Filters, Section } from "./Page.jsx";
import { ProfitRows } from "./ProfitRows.jsx";
import { Ring } from "./Ring.jsx";

const spans = ["month", "week", "day"];

function Graphs({ by, periods }) {
    const { t, date } = useLanguage();
    const [picked, setPicked] = useState(periods.length - 1);

    if (periods.every(({ start, ...numbers }) => start && Object.values(numbers).every((value) => value === 0))) return <Message level="h2" title={t.reports.nothingYet} />;

    // "31 Dec" and "Dec 2026", from "31 Dec 2026"
    const dayMonth = (day) => date(day).replace(/\s\S+$/, "");
    const monthYear = (day) => date(day).replace(/^\S+\s/, "");
    const lastDay = (start) => new Date(Date.parse(start) + 6 * 86400000);

    const nameOf = ({ start }) => ({ day: () => date(start), week: () => t.reports.fromTo({ from: dayMonth(start), to: dayMonth(lastDay(start)) }), month: () => monthYear(start) })[by]();

    const now = periods[picked];
    const isLast = picked === periods.length - 1;
    const { sold, bought, moneyIn, moneyOut, commission, interest, expenses, netProfit } = now;
    const earned = (Math.round(commission * 100) + Math.round(interest * 100)) / 100;
    const answer = (first, second, words) => (first === second ? (first ? t.reports.same : t.reports.nothing) : first > second ? words[0] : words[1]);

    return (
        <>
            <div className="mt-3 mb-4 flex flex-wrap items-center justify-between gap-x-6">
                <h2 aria-live="polite" className="text-name font-semibold">{isLast ? t.reports.now[by] + t.comma : ""}{nameOf(now)}</h2>
                <span className="flex gap-6 print:hidden">
                    <TextButton disabled={!picked} onClick={() => setPicked(picked - 1)} className="disabled:cursor-default disabled:opacity-40">{t.previous}</TextButton>
                    <TextButton disabled={isLast} onClick={() => setPicked(picked + 1)} className="disabled:cursor-default disabled:opacity-40">{t.next}</TextButton>
                </span>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(13.5rem,1fr))] gap-x-8 gap-y-10 border-y border-edge py-7 print:gap-y-6 print:py-4">
                <Ring
                    title={t.reports.trade}
                    answer={answer(sold, bought, [t.reports.moreSold, t.reports.moreBought])}
                    note={t.reports.difference(money(Math.abs(sold - bought)))}
                    parts={[{ text: t.reports.sold, colour: "in", value: sold }, { text: t.reports.bought, colour: "out", value: bought }]}
                />
                <Ring
                    title={t.reports.moneyMoved}
                    answer={answer(moneyIn, moneyOut, [t.reports.moreIn, t.reports.moreOut])}
                    note={t.reports.difference(money(Math.abs(moneyIn - moneyOut)))}
                    parts={[{ text: t.reports.moneyIn, colour: "in", value: moneyIn }, { text: t.reports.moneyOut, colour: "out", value: moneyOut }]}
                />
                {netProfit < 0 ? (
                    <Ring
                        title={t.reports.profitOrLoss}
                        answer={t.reports.loss}
                        note={t.reports.costsWere(money(expenses))}
                        parts={[{ text: t.reports.loss, colour: "less", value: -netProfit }, { text: interest ? t.reports.earned : t.reports.commission, colour: "in", value: earned }]}
                    />
                ) : (
                    <Ring
                        title={t.reports.profitOrLoss}
                        answer={answer(earned, 0, [t.reports.profit])}
                        note={interest ? t.reports.earnedWas(money(earned)) : t.reports.commissionWas(money(commission))}
                        parts={[{ text: t.reports.profit, colour: "in", value: netProfit }, { text: t.reports.costs, colour: "out", value: expenses }]}
                    />
                )}
            </div>
            <Section title={t.reports.profitOver[by]}>
                <ProfitRows rows={periods.slice(-6).toReversed().map((period) => ({ name: nameOf(period), profit: period.netProfit }))} />
            </Section>
            <details className="mt-8 not-open:print:hidden">
                <summary className="touch cursor-pointer font-semibold text-blue">{t.reports.allNumbers}</summary>
                <div role="region" aria-label={t.reports.allNumbers} tabIndex={0} className="overflow-x-auto">
                    <table className="w-full whitespace-nowrap">
                        <thead className="border-b-[1.5px] border-edge text-small text-second">
                            <tr>
                                <th scope="col" className="sticky start-0 bg-page py-2 pe-4 text-start font-semibold">{t.reports.when}</th>
                                {[t.reports.sold, t.reports.bought, t.reports.moneyIn, t.reports.moneyOut, t.reports.profit].map((text) => <th key={text} scope="col" className="ps-4 py-2 text-end font-semibold">{text}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {periods.toReversed().map((period) => (
                                <tr key={period.start} className={`border-b border-line ${period === now ? "bg-panel" : "bg-page"}`}>
                                    <th scope="row" className="sticky start-0 bg-inherit py-2.5 pe-4 text-start font-semibold">{nameOf(period)}</th>
                                    {["sold", "bought", "moneyIn", "moneyOut", "netProfit"].map((field) => <td key={field} className="ps-4 py-2.5 text-end"><bdi dir="ltr">{signed(period[field])}</bdi></td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </>
    );
}

// How the shop is doing: trade, money and profit of the last months, weeks or days
export function Overview() {
    const { t } = useLanguage();
    const [params] = useSearchParams();
    const by = spans.includes(params.get("by")) ? params.get("by") : "month";
    const overview = useData("/report/get-overview", { by }, { isList: true });

    return (
        <>
            <div className="flex"><Filters label={t.reports.countBy} name="by" options={spans.map((value) => ({ value: value === "month" ? "" : value, text: t.reports.spans[value] }))} /></div>
            <Loaded from={overview}>{(data) => <Graphs key={data.by} {...data} />}</Loaded>
        </>
    );
}
