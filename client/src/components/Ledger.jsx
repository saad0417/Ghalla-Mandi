import { useState } from "react";
import { useLanguage } from "../i18n/useLanguage.js";
import { extraClass } from "../lib/box.js";
import { useData } from "../lib/data.js";
import { amount, today } from "../lib/format.js";
import { balanceWords, ledgerWords } from "../lib/words.js";
import { TextButton } from "./Button.jsx";
import { Loaded, LoadingRows } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Period } from "./Period.jsx";
import { PrintLinks } from "./Print.jsx";
import { Row, Rows } from "./Rows.jsx";

// Everything that changed what a customer owes, newest first
export function Ledger({ customerId }) {
    const { t, date } = useLanguage();
    const [period, setPeriod] = useState({ from: "", to: "" });
    const [isPeriodOpen, setIsPeriodOpen] = useState(false);
    const ledger = useData(`/ledger/get-customer-ledger/${customerId}`, period, { isList: true });

    return (
        <>
            <div className="flex flex-wrap items-end justify-between gap-x-6 pb-3 print:hidden">
                {isPeriodOpen ? <div className="arrive"><Period value={period} onChange={setPeriod} max={today()} /></div> : <TextButton className={extraClass} onClick={() => setIsPeriodOpen(true)}>{t.chooseDays}</TextButton>}
                <div className={isPeriodOpen ? "mb-4" : ""}><PrintLinks /></div>
            </div>
            <Loaded from={ledger} loading={<LoadingRows isWide />}>
                {({ summary: { openingBalance, closingBalance }, entries }) => (
                    <>
                        <p className="mb-3 text-name font-semibold">{period.to ? t.ledger.atEnd({ day: date(period.to), balance: balanceWords(t, closingBalance) }) : t.ledger.now(balanceWords(t, closingBalance))}</p>
                        {entries.length ? (
                            <Rows wide="ledger" heads={["date", "happened", "number", "amount", "after"].map((head) => t.columns[head])}>
                                {entries.toReversed().map((entry) => {
                                    const { what, number, to } = ledgerWords(t, entry);
                                    return (
                                        <Row
                                            key={entry._id}
                                            wide="ledger"
                                            to={to}
                                            date={date(entry.date)}
                                            title={what}
                                            note={<span className="whitespace-nowrap">{number}</span>}
                                            end={<bdi dir="ltr">{entry.debit ? `+ ${amount(entry.debit)}` : `− ${amount(entry.credit)}`}</bdi>}
                                            state={balanceWords(t, entry.runningBalance)}
                                        />
                                    );
                                })}
                            </Rows>
                        ) : <Message level="h2" title={t.ledger.none} />}
                        <p className="pt-3 text-second">{period.from ? t.ledger.before({ day: date(period.from), balance: balanceWords(t, openingBalance) }) : t.ledger.start(balanceWords(t, openingBalance))}</p>
                        {entries.length > 0 && <p className="text-second">{t.ledger.signs}</p>}
                    </>
                )}
            </Loaded>
        </>
    );
}
