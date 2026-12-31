import { useLocation, useNavigate, useOutletContext, useParams } from "react-router";
import { toast } from "sonner";
import { Ask } from "../components/Ask.jsx";
import { Button, ButtonLink, TextLink } from "../components/Button.jsx";
import { List } from "../components/Lists.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { Actions, Section, Title } from "../components/Page.jsx";
import { PrintLinks, Ticket } from "../components/Print.jsx";
import { Problem } from "../components/Problem.jsx";
import { Facts } from "../components/Rows.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useData, useSave } from "../lib/data.js";
import { amount, money, name, rateMoney } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { chargeWords, itemWords, receiptState } from "../lib/words.js";

function Open({ receipt }) {
    const { t, date } = useLanguage();
    const user = useOutletContext();
    const navigate = useNavigate();
    const { state: saved } = useLocation();
    const { _id, receiptNumber, customer, movementType, status, items, charges, commissionAmount, commissionType, commissionValue, netAmount, amountSettled, amountRemaining, vehicleNumber, notes, cancelledReason } = receipt;
    const isBuy = movementType === "INWARD";
    const isDraft = status === "DRAFT";
    const canWrite = can(user, "MOVEMENT_MANAGE");
    const { state, isMarked, isOff } = receiptState(t, receipt);
    const sign = isBuy ? "−" : "+";

    const parts = [
        ...items.map((item) => ({ label: itemWords(t, item), note: t.receipt.at(rateMoney(item.ratePerUnit)) + (item.qualityNote ? t.comma + item.qualityNote : ""), value: amount(item.lineTotal) })),
        ...(commissionAmount ? [{ label: t.receipt.commissionWords({ type: commissionType, value: amount(commissionValue) }), value: `${sign} ${amount(commissionAmount)}` }] : []),
        ...charges.filter(({ borneBy }) => borneBy === "CUSTOMER").map((charge) => ({ label: chargeWords(t, charge), value: `${sign} ${amount(charge.amount)}` }))
    ];

    const finishing = useSave(() => request(`/inv/post-movement/${_id}`, { method: "PATCH" }), { onSuccess: () => toast.success(t.saved) });
    const canPay = status === "POSTED" && amountRemaining > 0 && can(user, "PAYMENT_MANAGE");
    const outstanding = useData(`/inv/get-outstanding/${_id}`, undefined, { enabled: isBuy && canPay });
    const hasToPay = isBuy && canPay ? outstanding.data?.total ?? 0 : 0;
    const payTo = `/payments/new?type=${isBuy ? "paid" : "received"}&customer=${customer?._id}&receipt=${_id}`;

    return (
        <>
            <Ticket
                kind={t.ticket[movementType]}
                value={money(netAmount)}
                label={t.ticket.total}
                state={state}
                facts={[[t.ticket.number, receiptNumber], [t.ticket.date, date(receipt.date)], [t.printSign.customer, <bdi key="name">{customer?.name}</bdi>], [t.receipt.truck, vehicleNumber && <bdi>{vehicleNumber}</bdi>]]}
                parts={parts}
                total={[[t.ticket.total, money(netAmount)], ...(!isDraft && !isOff && amountSettled > 0 ? [[t.ticket.paidSoFar, money(amountSettled)], [t.ticket.left, money(amountRemaining)]] : [])]}
            />
            <Title tab={receiptNumber} back="/receipts" end={<PrintLinks />}>{t.receipt.title(receiptNumber)}</Title>
            <p className="-mt-3 mb-1 text-name wrap-break-word computer:-mt-4">
                {isBuy ? t.receipt.boughtFrom : t.receipt.soldTo}{" "}
                <TextLink to={can(user, "CUSTOMER_VIEW") && `/customers/${customer?._id}`}><bdi>{customer?.name}</bdi></TextLink>
            </p>
            <p className="mb-6 text-second">
                <span className="me-4 inline-block">{date(receipt.date)}</span>
                <span className={isMarked ? `mark inline-block ${saved?.isNew ? "mark-new" : ""}` : "font-semibold text-ink"}>{state}</span>
            </p>

            {isDraft && (
                <div className="mb-6">
                    {saved?.problem && !finishing.error && <Problem error={saved.problem} />}
                    <Problem error={finishing.error} />
                    <p className="mb-4 text-second">{t.receipt.draftHint}</p>
                </div>
            )}
            {isOff && cancelledReason && cancelledReason !== "No reason provided" && <p className="mb-6 text-second">{t.why}: <bdi>{cancelledReason}</bdi></p>}

            <div className="computer:max-w-140">
                <Slip kind={t.ticket[movementType]} day={date(receipt.date)}>
                    <Sum
                        rows={parts}
                        total={isBuy ? t.receipt.youPay : t.receipt.theyPay}
                        value={money(netAmount)}
                    />
                    {!isDraft && !isOff && amountSettled > 0 && amountRemaining > 0 && <p className="mt-2 text-second">{t.receipt.paidSoFar({ paid: money(amountSettled), left: money(amountRemaining) })}</p>}
                </Slip>
            </div>

            <div className="mt-9">
                <Facts isWords rows={[
                    ...charges.filter(({ borneBy }) => borneBy === "AARTI").map((charge) => [t.receipt.ourCharge(chargeWords(t, charge)), amount(charge.amount)]),
                    [t.receipt.truck, vehicleNumber && <bdi>{vehicleNumber}</bdi>],
                    [t.notes, notes && <bdi>{notes}</bdi>]
                ]} />
            </div>

            <div className="mt-6">
                {isDraft && canWrite && (
                    <Actions aboveMenu>
                        <ButtonLink look="second" to="edit">{t.change}</ButtonLink>
                        <Button busy={finishing.isPending} onClick={() => finishing.mutate()}>{finishing.isPending ? t.saving : t.receipt.finish}</Button>
                    </Actions>
                )}
                {hasToPay > 0 && (
                    <div className="arrive mb-4 rounded-panel bg-panel px-4.5 py-3.5">
                        <p className="font-bold">{t.grainPay.hasToPay({ name: name(customer?.name), amount: money(hasToPay) })}</p>
                        <p className="text-second">{t.grainPay.hint}</p>
                    </div>
                )}
                {canPay && (
                    <Actions aboveMenu>
                        <ButtonLink look={hasToPay > 0 ? "second" : "main"} to={payTo}>{isBuy ? t.receipt.payNow : t.receipt.receiveNow}</ButtonLink>
                        {hasToPay > 0 && <ButtonLink to="pay-with-grain">{t.grainPay.button}</ButtonLink>}
                    </Actions>
                )}
                <div className="mt-5">
                    {isDraft && canWrite && (
                        <Ask
                            button={t.receipt.remove}
                            title={t.receipt.removeAsk}
                            text={t.receipt.removeText}
                            action={t.remove}
                            save={() => request(`/inv/delete-draft-movement/${_id}`, { method: "DELETE" })}
                            onDone={() => navigate("/receipts", { replace: true })}
                        />
                    )}
                    {status === "POSTED" && can(user, "MOVEMENT_CANCEL") && (amountSettled ? <p className="text-second">{t.receipt.cancelLater}</p> : (
                        <Ask
                            button={t.receipt.cancel}
                            title={t.receipt.cancelAsk(receiptNumber)}
                            text={t.receipt.cancelText(name(customer?.name))}
                            reason={t.whyOptional}
                            action={t.receipt.cancel}
                            done={t.receipt.cancelled}
                            save={(cancelledReason) => request(`/inv/cancel-movement/${_id}`, { method: "PATCH", body: { cancelledReason } })}
                        />
                    ))}
                </div>
            </div>

            {status !== "DRAFT" && can(user, "PAYMENT_VIEW") && (
                <Section title={t.receipt.payments}>
                    <List kind="payments" ofCustomer params={{ receipt: _id }} empty={{ title: t.payment.none }} />
                </Section>
            )}
        </>
    );
}

export default function Receipt() {
    const { id } = useParams();
    const receipt = useData(`/inv/get-movement-by-id/${id}`);

    return <Loaded from={receipt} loading={<LoadingPage />}>{(data) => <Open receipt={data} />}</Loaded>;
}
