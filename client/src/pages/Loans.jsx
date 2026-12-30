import { useOutletContext, useSearchParams } from "react-router";
import { ButtonLink } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Actions, Filters, Title } from "../components/Page.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { can } from "../lib/menu.js";

const statuses = { open: "ACTIVE,PARTIALLY_REPAID", closed: "CLOSED" };

export default function Loans() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const show = params.get("show");

    return (
        <>
            <Title>{t.menu.loans}</Title>
            <div className="mb-4 flex max-computer:-mb-px flex-wrap items-end justify-between gap-x-6">
                <Filters label={t.loan.filter} name="show" options={["", "open", "closed"].map((value) => ({ value, text: t.loanShow[value || "all"] }))} />
                {can(user, "LOAN_MANAGE") && <Actions aboveMenu><ButtonLink to="/loans/new">{t.loan.give}</ButtonLink></Actions>}
            </div>
            <List
                kind="loans"
                params={{ status: statuses[show], page: params.get("page") }}
                empty={show ? { title: t.loan.notFound, text: t.filterHint } : { title: t.loan.none, text: t.loan.noneHint }}
            />
        </>
    );
}
