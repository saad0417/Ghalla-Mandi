import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { ButtonLink, TextButton } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Actions, Filters, Title } from "../components/Page.jsx";
import { Period } from "../components/Period.jsx";
import { SearchBox } from "../components/SearchBox.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { can } from "../lib/menu.js";
import { usePeriod } from "../lib/usePeriod.js";

const shown = {
    due: { status: "POSTED", paymentStatus: "UNPAID,PARTIAL" },
    unfinished: { status: "DRAFT" },
    cancelled: { status: "CANCELLED" }
};

export default function Receipts() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const [period, setPeriod] = usePeriod();
    const [isPeriodOpen, setIsPeriodOpen] = useState(Boolean(period.from || period.to));
    const [find, show, type, page] = ["find", "show", "type", "page"].map((name) => params.get(name));
    const isFiltered = find || show || type || period.from || period.to;

    return (
        <>
            <Title>{t.menu.receipts}</Title>
            {can(user, "MOVEMENT_MANAGE") && (
                <div className="mb-5"><Actions aboveMenu>
                    <ButtonLink to="/receipts/new?type=buy">{t.receipt.buy}</ButtonLink>
                    <ButtonLink to="/receipts/new?type=sell">{t.receipt.sell}</ButtonLink>
                </Actions></div>
            )}
            <SearchBox label={t.receipt.find} />
            <div className="mt-3 mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
                <Filters label={t.receipt.filter} name="show" options={["", "due", "unfinished", "cancelled"].map((value) => ({ value, text: t.receiptShow[value || "all"] }))} />
                <Filters label={t.receipt.filterType} name="type" options={["", "buy", "sell"].map((value) => ({ value, text: t.receiptType[value || "all"] }))} />
                {!isPeriodOpen && <TextButton className="rounded-box border border-edge px-3" onClick={() => setIsPeriodOpen(true)}>{t.chooseDays}</TextButton>}
            </div>
            {isPeriodOpen && <Period value={period} onChange={setPeriod} />}
            <List
                kind="receipts"
                params={{ ...shown[show], movementType: { buy: "INWARD", sell: "OUTWARD" }[type], receiptNumber: find, ...period, page }}
                empty={isFiltered ? { title: t.receipt.notFound, text: find ? t.receipt.findHint : t.filterHint } : { title: t.receipt.none, text: t.receipt.noneHint }}
            />
        </>
    );
}
