import { useState } from "react";
import { useNavigate, useOutletContext, useSearchParams } from "react-router";
import { AccountForm } from "../components/AccountForm.jsx";
import { Button } from "../components/Button.jsx";
import { Journal } from "../components/Journal.jsx";
import { Loaded } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Filters, Section, Title } from "../components/Page.jsx";
import { Row, Rows } from "../components/Rows.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData } from "../lib/data.js";
import { can } from "../lib/menu.js";
import { balanceWords } from "../lib/words.js";

function Accounts({ accounts, canAdd }) {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [isAdding, setIsAdding] = useState(false);

    return (
        <>
            <Loaded from={accounts}>
                {(list) => (list.length ? Object.keys(t.books.kind).map((kind) => {
                    const some = list.filter(({ accountType }) => accountType === kind).toSorted((a, b) => a.name.localeCompare(b.name));

                    return some.length > 0 && (
                        <Section key={kind} title={t.books.kind[kind]} className="mt-6!">
                            <Rows>
                                {some.map(({ _id, name, accountCode, isActive }) => <Row key={_id} to={`/books/${_id}`} title={name} note={accountCode} state={isActive ? "" : t.turnedOff} />)}
                            </Rows>
                        </Section>
                    );
                }) : <Message level="h2" title={t.books.none} text={canAdd ? t.books.noneHint : ""} />)}
            </Loaded>
            {canAdd && (
                <div className="mt-6">
                    <Actions aboveMenu><Button className="computer:flex-none!" onClick={() => setIsAdding(true)}>{t.books.add}</Button></Actions>
                    <Sheet isOpen={isAdding} onClose={() => setIsAdding(false)} title={t.books.add}>
                        <AccountForm onSaved={({ _id }) => navigate(`/books/${_id}`)} />
                    </Sheet>
                </div>
            )}
        </>
    );
}

// Every balance is added up again from the ledger
function Check() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const wrong = useData("/report/get-balance-mismatches", undefined, { staleTime: 0 });

    return (
        <Loaded from={wrong}>
            {(list) => (list.length ? (
                <>
                    <h2 className="mb-3 text-name font-semibold">{t.books.wrong(list.length)}</h2>
                    <Rows>
                        {list.map(({ _id, name, currentBalance, ledgerBalance }) => (
                            <Row
                                key={_id}
                                to={can(user, "CUSTOMER_VIEW") ? `/customers/${_id}` : undefined}
                                title={name}
                                note={t.books.ledgerSays(balanceWords(t, ledgerBalance))}
                                end={<span className="font-normal">{balanceWords(t, currentBalance)}</span>}
                                state={t.books.different}
                                isMarked
                            />
                        ))}
                    </Rows>
                </>
            ) : <Message level="h2" title={t.books.allRight} />)}
        </Loaded>
    );
}

export default function Books() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const accounts = useData("/account/get-all-accounts", undefined, { enabled: can(user, "ACCOUNT_VIEW") });

    const tabs = [can(user, "ACCOUNT_VIEW") && "accounts", can(user, "JOURNAL_VIEW") && "journal", can(user, "REPORT_VIEW") && "check"].filter(Boolean);
    const [first] = tabs;
    const show = tabs.find((tab) => tab === params.get("show")) ?? first;

    return (
        <>
            <Title>{t.menu.books}</Title>
            {tabs.length > 1 && <Filters label={t.books.parts} name="show" options={tabs.map((tab) => ({ value: tab === first ? "" : tab, text: t.books.tab[tab] }))} />}
            <p className="mt-2 mb-5 max-w-[65ch] text-second">{t.books.about[show]}</p>
            {show === "accounts" && <Accounts accounts={accounts} canAdd={can(user, "ACCOUNT_MANAGE")} />}
            {show === "journal" && <Journal accounts={accounts.data ?? []} />}
            {show === "check" && <Check />}
        </>
    );
}
