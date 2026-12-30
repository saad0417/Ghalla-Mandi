import { useLocation, useOutletContext, useParams } from "react-router";
import { Ask } from "../components/Ask.jsx";
import { ButtonLink, TextLink } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { Actions, Section, Title } from "../components/Page.jsx";
import { PrintLinks, Ticket } from "../components/Print.jsx";
import { Facts } from "../components/Rows.jsx";
import { Sum } from "../components/Sum.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useData } from "../lib/data.js";
import { amount, money, name } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { loanState } from "../lib/words.js";

function Open({ loan }) {
    const { t, date } = useLanguage();
    const user = useOutletContext();
    const { state: saved } = useLocation();
    const { _id, loanNumber, customer, principalAmount, repaidAmount, remainingAmount, dueDate, expectedSettlementProduct: grain, disbursementPayment: payment, notes } = loan;
    const { state, isMarked, isOff } = loanState(t, loan);
    const canPay = can(user, "PAYMENT_MANAGE");

    return (
        <>
            <Ticket
                kind={t.ticket.LOAN}
                value={money(principalAmount)}
                label={t.ticket.lent}
                state={state}
                facts={[[t.ticket.number, loanNumber], [t.ticket.date, date(loan.loanDate)], [t.printSign.customer, <bdi key="name">{customer?.name}</bdi>], [t.loan.due, dueDate && date(dueDate)], [t.loan.withGrain, grain && <bdi>{grain.productName}</bdi>]]}
                parts={[]}
                total={[[t.ticket.lent, money(principalAmount)], [t.ticket.repaid, money(repaidAmount)], [t.loan.left, money(isOff ? 0 : remainingAmount)]]}
            />
            <Title tab={loanNumber} end={<PrintLinks />}>{t.loan.title(loanNumber)}</Title>
            <p className="-mt-3 mb-1 text-name wrap-break-word computer:-mt-4">
                {t.loan.givenTo}{" "}
                <TextLink to={can(user, "CUSTOMER_VIEW") && `/customers/${customer?._id}`}><bdi>{customer?.name}</bdi></TextLink>
            </p>
            <p className="mb-6 text-second">
                <span className="me-4 inline-block">{date(loan.loanDate)}</span>
                <span className={isMarked ? `mark inline-block ${saved?.isNew ? "mark-new" : ""}` : "font-semibold text-ink"}>{state}</span>
            </p>
            <div className="rounded-panel bg-panel p-4.5 computer:max-w-140 computer:p-7">
                <Sum
                    rows={[
                        { label: t.loan.given, value: amount(principalAmount) },
                        { label: t.loan.back, value: `− ${amount(repaidAmount)}`, isHidden: !repaidAmount }
                    ]}
                    total={t.loan.left}
                    value={money(isOff ? 0 : remainingAmount)}
                />
            </div>
            <div className="mt-4">
                <Facts isWords rows={[
                    [t.loan.due, dueDate && date(dueDate)],
                    [t.loan.withGrain, grain && <bdi>{grain.productName}</bdi>],
                    [t.loan.payment, payment && <TextLink to={can(user, "PAYMENT_VIEW") && `/payments/${payment._id}`}>{payment.voucherNumber}</TextLink>],
                    [t.notes, notes && <bdi>{notes}</bdi>]
                ]} />
            </div>
            {!isOff && remainingAmount > 0 && (canPay || can(user, "LOAN_MANAGE")) && (
                <div className="mt-6">
                    <Actions aboveMenu>
                        {can(user, "LOAN_MANAGE") && can(user, "MOVEMENT_VIEW") && <ButtonLink look="second" to="settle">{t.loan.fromGrain}</ButtonLink>}
                        {canPay && <ButtonLink to={`/payments/new?type=received&customer=${customer?._id}&loan=${_id}`}>{t.loan.repay}</ButtonLink>}
                    </Actions>
                </div>
            )}
            {canPay && !isOff && payment && (
                <div className="mt-2">
                    {repaidAmount ? <p className="pt-2 text-second">{t.loan.cancelLater}</p> : (
                        <Ask
                            button={t.loan.cancel}
                            title={t.loan.cancelAsk(loanNumber)}
                            text={t.loan.cancelText(name(customer?.name))}
                            reason={t.whyOptional}
                            action={t.loan.cancel}
                            done={t.receipt.cancelled}
                            save={(cancelledReason) => request(`/payment/cancel-payment/${payment._id}`, { method: "PATCH", body: { cancelledReason } })}
                        />
                    )}
                </div>
            )}
            {!isOff && can(user, "PAYMENT_VIEW") && (
                <Section title={t.loan.repayments}>
                    <List kind="payments" ofCustomer params={{ loan: _id }} empty={{ title: t.loan.noRepayments }} />
                </Section>
            )}
        </>
    );
}

export default function Loan() {
    const { id } = useParams();
    const loan = useData(`/loan/get-loan-by-id/${id}`);

    return <Loaded from={loan} loading={<LoadingPage />}>{(data) => <Open loan={data} />}</Loaded>;
}
