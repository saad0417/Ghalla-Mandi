import { useState } from "react";
import { useLocation, useOutletContext, useParams } from "react-router";
import { toast } from "sonner";
import { Ask } from "../components/Ask.jsx";
import { Button, TextButton, TextLink } from "../components/Button.jsx";
import { ChangePictures } from "../components/ChangePictures.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { Section, Title } from "../components/Page.jsx";
import { PickOpen } from "../components/PickOpen.jsx";
import { Picture } from "../components/Picture.jsx";
import { PrintLinks, Ticket } from "../components/Print.jsx";
import { Problem } from "../components/Problem.jsx";
import { Facts } from "../components/Rows.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useData, useSave, useUnpaid } from "../lib/data.js";
import { amount, money, name } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { shareAmount } from "../lib/receipt.js";
import { paymentState } from "../lib/words.js";

// Money that was not given to a receipt, for example an advance
function UseMoney({ payment: { _id, customer, direction, unallocatedAmount } }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const { data: receipts = [] } = useUnpaid(customer?._id, direction, can(user, "MOVEMENT_VIEW"));
    const [isOpen, setIsOpen] = useState(false);
    const [picked, setPicked] = useState([]);
    const { parts } = shareAmount(unallocatedAmount, receipts.filter((receipt) => picked.includes(receipt._id)));

    const saving = useSave(() => request(`/payment/allocate-payment/${_id}`, {
        method: "PATCH",
        body: { allocations: parts.map(({ id, amount: part }) => ({ targetType: "INVENTORY_MOVEMENT", inventoryMovement: id, amount: part })) }
    }), {
        onSuccess: () => {
            setIsOpen(false);
            toast.success(t.saved);
        }
    });

    if (!receipts.length) return null;

    const open = () => {
        saving.reset();
        setPicked(receipts.map((receipt) => receipt._id));
        setIsOpen(true);
    };

    return (
        <p className="mt-4 flex flex-wrap items-center gap-x-5">
            {t.payment.notUsed(money(unallocatedAmount))}
            <TextButton onClick={open}>{t.payment.use}</TextButton>
            <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={t.payment.whichReceipts}>
                <PickOpen label={t.payment.notUsed(money(unallocatedAmount))} items={receipts} picked={picked} onPick={setPicked} parts={parts} />
                <Problem error={saving.error} />
                <Button className="w-full" busy={saving.isPending} onClick={() => { if (parts.length) saving.mutate(); }}>{saving.isPending ? t.saving : t.save}</Button>
            </Sheet>
        </p>
    );
}

// A cheque or a transfer, with its picture and what the bank said
function BankPart({ payment, part, canWrite }) {
    const { t, date } = useLanguage();
    const isCheque = part.method === "CHEQUE";
    const isWaiting = part.clearanceStatus === "PENDING" && payment.status !== "CANCELLED";
    const save = (status) => () => request(`/payment/update-cheque-status/${payment._id}/${part._id}`, { method: "PATCH", body: { status } });

    return (
        <Section
            title={isCheque ? t.payment.cheque(name(part.chequeNumber)) : t.method.BANK_TRANSFER}
            end={canWrite && (
                <ChangePictures
                    button={part.image ? t.picture.change : t.picture.add}
                    path={`/payment/update-breakdown-image/${payment._id}/${part._id}`}
                    fields={[{ name: "image", label: isCheque ? t.cheque.picture : t.payment.slip }]}
                />
            )}
        >
            {isWaiting && canWrite && (
                <div className="mb-4 rounded-panel bg-panel p-4.5">
                    <p><span className="mark font-semibold">{t.payment.chequeState.PENDING}</span></p>
                    <p className="mt-2 mb-2 text-second">{t.payment.waitingHint}</p>
                    <div className="flex flex-wrap gap-3">
                        <Ask look="main" button={t.payment.bankPaid} title={t.payment.bankPaidAsk} text={t.payment.bankPaidText} action={t.payment.bankPaid} done={t.saved} save={save("CLEARED")} />
                        <Ask button={t.payment.bouncedButton} title={t.payment.bouncedAsk} text={t.payment.bouncedText({ amount: money(part.amount), name: name(payment.customer?.name) })} action={t.payment.bouncedButton} done={t.saved} save={save("BOUNCED")} />
                    </div>
                </div>
            )}
            <Facts isWords rows={[
                [t.amount, money(part.amount)],
                [t.cheque.place, isCheque && !(isWaiting && canWrite) && t.payment.chequeState[part.clearanceStatus]],
                [t.bank.bank, part.bank && <bdi>{[part.bank.bankName, part.bank.branchName].filter(Boolean).join(", ")}</bdi>],
                [t.cheque.account, isCheque && <bdi>{part.accountHolderName}</bdi>],
                [t.cheque.date, isCheque && date(part.chequeDate)],
                [t.payment.transferNumber, part.transactionId && <bdi dir="ltr">{part.transactionId}</bdi>]
            ]} />
            {part.image && <div className="mt-4 max-w-72"><Picture key={part.image} src={part.image} alt={isCheque ? t.cheque.picture : t.payment.slip} /></div>}
        </Section>
    );
}

function Open({ payment }) {
    const { t, date } = useLanguage();
    const user = useOutletContext();
    const { state: saved } = useLocation();
    const { _id, voucherNumber, customer, direction, purpose, totalAmount, breakdowns, allocations, unallocatedAmount, linkedPayment, notes, cancelledReason, status } = payment;
    const isReceived = direction === "RECEIVED";
    const canWrite = can(user, "PAYMENT_MANAGE");
    const isLoanGiven = purpose === "LOAN_DISBURSEMENT";
    const { state, isMarked, isOff } = paymentState(t, payment);
    // A bounced cheque was never money
    const isBounced = ({ clearanceStatus }) => clearanceStatus === "BOUNCED";
    const lost = breakdowns.filter(isBounced).reduce((total, part) => total + Math.round(part.amount * 100), 0);
    const isAlive = !["CANCELLED", "BOUNCED"].includes(status);
    // The backend writes the notes of these payments itself
    const isOwnNote = !isLoanGiven && !linkedPayment;

    const parts = breakdowns.map((part) => ({ label: t.method[part.method], note: isBounced(part) && t.payment.chequeState.BOUNCED, value: isBounced(part) ? <s className="text-second">{amount(part.amount)}</s> : amount(part.amount) }));
    const value = money((Math.round(totalAmount * 100) - lost) / 100);

    return (
        <>
            <Ticket
                kind={t.ticket[direction]}
                value={value}
                label={isReceived ? t.ticket.received : t.ticket.paid}
                state={(isMarked || isOff || status === "BOUNCED") && state}
                facts={[[t.ticket.number, voucherNumber], [t.ticket.date, date(payment.date)], [t.printSign.customer, <bdi key="name">{customer?.name}</bdi>], [t.ticket.purpose, t.purpose[purpose]]]}
                parts={breakdowns.map((part, index) => ({ ...parts[index], note: [parts[index].note, part.chequeNumber && name(part.chequeNumber), part.bank && name(part.bank.bankName), part.transactionId && name(part.transactionId)].filter(Boolean).join(t.comma) }))}
                total={[[isReceived ? t.ticket.received : t.ticket.paid, value]]}
            />
            <Title tab={voucherNumber} back="/payments" end={<PrintLinks />}>{t.payment.title(voucherNumber)}</Title>
            <p className="-mt-3 mb-1 text-name wrap-break-word computer:-mt-4">
                {isReceived ? t.payment.receivedFrom : t.payment.paidTo}{" "}
                <TextLink to={can(user, "CUSTOMER_VIEW") && `/customers/${customer?._id}`}><bdi>{customer?.name}</bdi></TextLink>
            </p>
            <p className="mb-6 text-second">
                <span className="me-4 inline-block">{date(payment.date)}</span>
                <span className="me-4 inline-block">{t.purpose[purpose]}</span>
                {(isMarked || isOff || status === "BOUNCED") && <span className={isMarked ? `mark inline-block ${saved?.isNew ? "mark-new" : ""}` : "font-semibold text-ink"}>{state}</span>}
            </p>
            {isOff && cancelledReason && cancelledReason !== "No reason provided" && <p className="mb-6 text-second">{t.why}: <bdi>{cancelledReason}</bdi></p>}

            <div className="computer:max-w-140">
                <Slip kind={t.ticket[direction]} day={date(payment.date)}>
                    <Sum
                        rows={parts}
                        total={isReceived ? t.payment.youReceived : t.payment.youPaid}
                        value={value}
                    />
                </Slip>
            </div>
            {canWrite && isAlive && !isLoanGiven && unallocatedAmount > 0 && <UseMoney payment={payment} />}

            {allocations.length > 0 && (
                <Section title={t.payment.usedFor}>
                    <Facts rows={allocations.map(({ inventoryMovement: receipt, loan, amount: part }) => [
                        receipt
                            ? <TextLink to={can(user, "MOVEMENT_VIEW") && `/receipts/${receipt._id}`}>{t.payment.receipt(receipt.receiptNumber)}</TextLink>
                            : <TextLink to={can(user, "LOAN_VIEW") && `/loans/${loan?._id}`}>{t.payment.loan(loan?.loanNumber)}</TextLink>,
                        amount(part),
                        receipt?._id ?? loan?._id
                    ])} />
                </Section>
            )}
            {breakdowns.filter(({ method }) => ["CHEQUE", "BANK_TRANSFER"].includes(method)).map((part) => <BankPart key={part._id} payment={payment} part={part} canWrite={canWrite} />)}
            <div className="mt-6">
                <Facts isWords rows={[
                    [t.payment.together, linkedPayment && <TextLink to={`/payments/${linkedPayment}`}>{t.payment.otherPayment}</TextLink>],
                    [t.menu.loans, isLoanGiven && notes?.match(/LOAN-\d+/)?.[0]],
                    [t.notes, isOwnNote && notes && <bdi>{notes}</bdi>]
                ]} />
            </div>
            {can(user, "PAYMENT_CANCEL") && isAlive && (
                <div className="mt-6">
                    <Ask
                        button={t.payment.cancel}
                        title={t.payment.cancelAsk(voucherNumber)}
                        text={[t.payment.cancelText(name(customer?.name)), linkedPayment && t.payment.cancelBoth, isLoanGiven && t.payment.cancelLoan].filter(Boolean).join(" ")}
                        reason={t.whyOptional}
                        action={t.payment.cancel}
                        done={t.receipt.cancelled}
                        save={(reason) => request(`/payment/cancel-payment/${_id}`, { method: "PATCH", body: { cancelledReason: reason } })}
                    />
                </div>
            )}
        </>
    );
}

export default function Payment() {
    const { id } = useParams();
    const payment = useData(`/payment/get-payment-by-id/${id}`);

    return <Loaded from={payment} loading={<LoadingPage />}>{(data) => <Open key={data._id} payment={data} />}</Loaded>;
}
