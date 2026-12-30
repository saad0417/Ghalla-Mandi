import { useSearchParams } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData } from "../lib/data.js";
import { amount, name, today } from "../lib/format.js";
import { usePeriod } from "../lib/usePeriod.js";
import { Loaded } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Period } from "./Period.jsx";
import { Row, Rows } from "./Rows.jsx";
import { TurnPage } from "./TurnPage.jsx";

const LIMIT = 25;

// Where money came from and where it went. accounts gives the names, account shows only one of them.
export function Journal({ accounts, account }) {
    const { t, date } = useLanguage();
    const [params] = useSearchParams();
    const [period, setPeriod] = usePeriod();
    const page = Number(params.get("page")) || 1;
    const path = "/journal/get-all-journal-entries";
    const journal = useData(path, { account, ...period, page, limit: LIMIT }, { isList: true });
    // The backend does not count the entries, so the next page is asked for when this one is full
    const next = useData(path, { account, ...period, page: page + 1, limit: LIMIT }, { enabled: journal.data?.length === LIMIT });

    // Credit is the side money leaves, debit is the side it arrives
    const namesOf = (lines, side) => lines
        .filter((line) => line[side] > 0)
        .map((line) => name(accounts.find(({ _id }) => _id === line.account)?.name ?? t.books.someAccount))
        .join(t.comma);

    return (
        <>
            <Period value={period} onChange={setPeriod} max={today()} />
            <Loaded from={journal}>
                {(entries) => (entries.length ? (
                    <div>
                        <Rows>
                            {entries.map(({ _id, date: day, sourceType, lines }) => (
                                <Row
                                    key={_id}
                                    date={date(day)}
                                    title={t.books.source[sourceType]}
                                    note={<span className="block">{t.books.moved({ from: namesOf(lines, "credit"), to: namesOf(lines, "debit") })}</span>}
                                    end={amount(lines.reduce((total, { debit }) => total + Math.round(debit * 100), 0) / 100)}
                                />
                            ))}
                        </Rows>
                        <TurnPage page={page} hasNext={Boolean(entries.length === LIMIT && next.data?.length)} />
                    </div>
                ) : <Message level="h2" title={t.books.noEntries} />)}
            </Loaded>
        </>
    );
}
