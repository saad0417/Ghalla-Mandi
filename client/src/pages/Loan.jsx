import { useLocation, useOutletContext, useParams } from "react-router";
import { Ask } from "../components/Ask.jsx";
import { ButtonLink, TextLink } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { Section, Title } from "../components/Page.jsx";
import { PrintLinks, Ticket } from "../components/Print.jsx";
import { Facts } from "../components/Rows.jsx";
import { Slip } from "../components/Slip.jsx";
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
    const { _id, loanNumber, customer, principalAmount, interestAmount, repaidAmount, remainingAmount, dueDate, expectedSettlementProduct: grain, disbursementPayment: payment, notes } = loan;
    const { state, isMarked, isOff } = loanState(t, loan);
    const canPay = can(user, "PAYMENT_MANAGE");

    // Each way opens its own form, already filled in with what is left
    const payWays = [
        ...(canPay ? ["CASH", "CHEQUE", "BANK_TRANSFER"].map((method) => [`/payments/new?type=received&customer=${customer?._id}&loan=${_id}&method=${method}`, t.method[method]]) : []),
        ...(can(user, "LOAN_MANAGE") && can(user, "MOVEMENT_VIEW") ? [["settle", t.method.ADJUSTMENT]] : [])
    ];

    return (
        <>
            <Ticket
                kind={t.ticket.LOAN}
                value={money(principalAmount)}
                label={t.ticket.lent}
                state={state}
                facts={[[t.ticket.number, loanNumber], [t.ticket.date, date(loan.loanDate)], [t.printSign.customer, <bdi key="name">{customer?.name}</bdi>], [t.loan.due, dueDate && date(dueDate)], [t.loan.withGrain, grain && <bdi>{grain.productName}</bdi>]]}
                parts={[]}
                total={[[t.ticket.lent, money(principalAmount)], ...(interestAmount ? [[t.loan.interestAsk, money(interestAmount)]] : []), [t.ticket.repaid, money(repaidAmount)], [t.loan.left, money(isOff ? 0 : remainingAmount)]]}
            />
            <Title tab={loanNumber} back="/loans" end={<PrintLinks />}>{t.loan.title(loanNumber)}</Title>
            <p className="-mt-3 mb-1 text-name wrap-break-word computer:-mt-4">
                {t.loan.givenTo}{" "}
                <TextLink to={can(user, "CUSTOMER_VIEW") && `/customers/${customer?._id}`}><bdi>{customer?.name}</bdi></TextLink>
            </p>
            <p className="mb-6 text-second">
                <span className="me-4 inline-block">{date(loan.loanDate)}</span>
                <span className={isMarked ? `mark inline-block ${saved?.isNew ? "mark-new" : ""}` : "font-semibold text-ink"}>{state}</span>
            </p>
            <div className="computer:max-w-140">
                <Slip kind={t.ticket.LOAN} day={date(loan.loanDate)}>
                    <Sum
                        rows={[
                            { label: t.loan.given, value: amount(principalAmount) },
                            { label: t.loan.interestAsk, value: `+ ${amount(interestAmount)}`, isHidden: !interestAmount },
                            { label: t.loan.back, value: `− ${amount(repaidAmount)}`, isHidden: !repaidAmount }
                        ]}
                        total={t.loan.left}
                        value={money(isOff ? 0 : remainingAmount)}
                    />
                </Slip>
            </div>
            {!isOff && remainingAmount > 0 && payWays.length > 0 && (
                <Section title={t.loan.howRepay} className="print:hidden">
                    <div className="grid grid-cols-2 gap-2.5 computer:grid-cols-4">
                        {payWays.map(([to, text]) => <ButtonLink key={to} to={to} className="px-2! max-computer:text-body!">{text}</ButtonLink>)}
                    </div>
                </Section>
            )}
            <div className="mt-6">
                <Facts isWords rows={[
                    [t.loan.due, dueDate && date(dueDate)],
                    [t.loan.withGrain, grain && <bdi>{grain.productName}</bdi>],
                    [t.loan.payment, payment && <TextLink to={can(user, "PAYMENT_VIEW") && `/payments/${payment._id}`}>{payment.voucherNumber}</TextLink>],
                    [t.notes, notes && <bdi>{notes}</bdi>]
                ]} />
            </div>
            {can(user, "PAYMENT_CANCEL") && !isOff && payment && (
                <div className="mt-5">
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
