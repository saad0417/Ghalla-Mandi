import { useState } from "react";
import { useOutletContext, useSearchParams } from "react-router";
import { ButtonLink, TextButton } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Actions, Filters, Title } from "../components/Page.jsx";
import { Period } from "../components/Period.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { can } from "../lib/menu.js";
import { usePeriod } from "../lib/usePeriod.js";

const shown = { waiting: { chequeStatus: "PENDING" }, cancelled: { status: "CANCELLED" } };

export default function Payments() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const [period, setPeriod] = usePeriod();
    const [isPeriodOpen, setIsPeriodOpen] = useState(Boolean(period.from || period.to));
    const [show, type, page] = ["show", "type", "page"].map((name) => params.get(name));
    const isFiltered = show || type || period.from || period.to;

    return (
        <>
            <Title>{t.menu.payments}</Title>
            {can(user, "PAYMENT_MANAGE") && (
                <Actions aboveMenu>
                    <ButtonLink to="/payments/new?type=received">{t.payment.receive}</ButtonLink>
                    <ButtonLink to="/payments/new?type=paid">{t.payment.pay}</ButtonLink>
                </Actions>
            )}
            <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3 computer:mt-5">
                <Filters label={t.payment.filter} name="show" options={["", "waiting", "cancelled"].map((value) => ({ value, text: t.paymentShow[value || "all"] }))} />
                <Filters label={t.payment.filterType} name="type" options={["", "received", "paid"].map((value) => ({ value, text: t.paymentType[value || "all"] }))} />
                {!isPeriodOpen && <TextButton className="rounded-box border border-edge px-3" onClick={() => setIsPeriodOpen(true)}>{t.chooseDays}</TextButton>}
            </div>
            {isPeriodOpen && <Period value={period} onChange={setPeriod} />}
            <List
                kind="payments"
                params={{ ...shown[show], direction: type?.toUpperCase(), ...period, page }}
                empty={isFiltered ? { title: t.payment.notFound, text: t.filterHint } : { title: t.payment.none, text: t.payment.noneHint }}
            />
        </>
    );
}
