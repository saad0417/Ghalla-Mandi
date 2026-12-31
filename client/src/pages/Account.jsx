import { useState } from "react";
import { useOutletContext, useParams } from "react-router";
import { AccountForm } from "../components/AccountForm.jsx";
import { Ask } from "../components/Ask.jsx";
import { Button } from "../components/Button.jsx";
import { Journal } from "../components/Journal.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { OpeningBalance } from "../components/OpeningBalance.jsx";
import { Section, Title } from "../components/Page.jsx";
import { Facts } from "../components/Rows.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { Sum } from "../components/Sum.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useBanks, useData } from "../lib/data.js";
import { money, name } from "../lib/format.js";
import { can } from "../lib/menu.js";

function Open({ account, accounts }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [isRenaming, setIsRenaming] = useState(false);
    const { data: banks = [] } = useBanks();
    const { _id, accountType, accountCode, balance, isActive } = account;
    const canChange = can(user, "ACCOUNT_MANAGE");
    const bank = banks.find((item) => item._id === account.bank);

    return (
        <>
            <Title tab={account.name} back="/books"><bdi>{account.name}</bdi></Title>
            {!isActive && <p className="-mt-3 mb-5 text-second">{t.turnedOff}</p>}
            <div className="rounded-panel bg-panel p-4.5 computer:max-w-140 computer:p-7">
                <Sum rows={[]} total={t.books.balance[accountType]} value={<bdi dir="ltr">{balance < 0 && "− "}{money(balance)}</bdi>} />
            </div>
            <div className="mt-4">
                <Facts isWords rows={[
                    [t.books.type, t.books.kind[accountType]],
                    [t.books.number, accountCode],
                    [t.books.bank, bank && <bdi>{[bank.bankName, bank.branchName].filter(Boolean).join(", ")}</bdi>]
                ]} />
            </div>
            {canChange && (
                <div className="mt-5 flex flex-wrap items-center gap-3">
                    {/* Only the first entry of an account with real money can be a starting balance */}
                    {accountType === "ASSET" && isActive && balance === 0 && <OpeningBalance account={account} owners={accounts.filter((item) => item.accountType === "EQUITY" && item.isActive)} />}
                    <Button look="second" size="small" onClick={() => setIsRenaming(true)}>{t.books.rename}</Button>
                    <Ask
                        button={isActive ? t.turnOff : t.turnOn}
                        look={isActive ? "problem" : "main"}
                        title={isActive ? t.books.turnOffAsk(name(account.name)) : t.books.turnOnAsk(name(account.name))}
                        text={isActive ? t.books.turnOffText : ""}
                        action={isActive ? t.turnOff : t.turnOn}
                        done={t.saved}
                        save={() => request(`/account/update-account/${_id}`, { method: "PATCH", body: { isActive: !isActive } })}
                    />
                    <Sheet isOpen={isRenaming} onClose={() => setIsRenaming(false)} title={t.books.rename}>
                        <AccountForm account={account} onSaved={() => setIsRenaming(false)} />
                    </Sheet>
                </div>
            )}
            {can(user, "JOURNAL_VIEW") && <Section title={t.books.tab.journal}><Journal accounts={accounts} account={_id} /></Section>}
        </>
    );
}

export default function Account() {
    const { id } = useParams();
    const account = useData(`/account/get-account-by-id/${id}`);
    const { data: accounts = [] } = useData("/account/get-all-accounts");

    return <Loaded from={account} loading={<LoadingPage />}>{(data) => <Open account={data} accounts={accounts} />}</Loaded>;
}
