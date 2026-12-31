import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useOutletContext, useParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { Button, ButtonLink } from "../components/Button.jsx";
import { AmountField, Field } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title, TwoParts } from "../components/Page.jsx";
import { Problem } from "../components/Problem.jsx";
import { Sentence } from "../components/Sentence.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { Split, Ways } from "../components/Ways.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { newKey, useData, useSave, useUnpaid } from "../lib/data.js";
import { moveOnEnter, needAmount, toBreakdowns, totalOf, useLeave } from "../lib/forms.js";
import { amount, money, name, parseAmount, today } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { receiptWords } from "../lib/words.js";

const cents = (value) => Math.round(value * 100);

// The customer sold us grain. A part of its price repays the loan, and the rest can be paid now.
function Form({ loan, receipts }) {
    const { t, date } = useLanguage();
    const [key] = useState(newKey);
    const most = (receipt) => amount(Math.min(receipt.amountRemaining, loan.remainingAmount));
    const form = useForm({ defaultValues: { receipt: receipts[0]._id, loanAmount: most(receipts[0]), whole: "", ways: [] } });
    const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = form;
    const [receiptId, loanText, ways] = useWatch({ control, name: ["receipt", "loanAmount", "ways"] });

    const receipt = receipts.find(({ _id }) => _id === receiptId);
    const loanAmount = parseAmount(loanText) || 0;
    const paidNow = totalOf(ways);
    const loanAfter = (cents(loan.remainingAmount) - cents(loanAmount)) / 100;
    const receiptAfter = (cents(receipt.amountRemaining) - cents(loanAmount) - cents(paidNow)) / 100;
    const problem = loanAfter < 0 ? t.loan.tooMuchLoan(money(loan.remainingAmount)) : receiptAfter < 0 ? t.loan.tooMuchReceipt(money(receipt.amountRemaining)) : "";

    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave((values) => request(`/loan/settle-loan-from-crop/${loan._id}`, {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: { inventoryMovement: values.receipt, loanAmount, breakdowns: toBreakdowns(values.ways) }
    }), {
        onSuccess: () => {
            toast.success(t.saved);
            leave(`/loans/${loan._id}`, { replace: true });
        }
    });

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={handleSubmit((values) => { if (!problem) saving.mutate(values); })}>
            <TwoParts paper={
                <Slip kind={t.ticket.LOAN} day={date(today())}>
                    <div aria-live="polite">
                        <p className="mb-5 text-name leading-snug wrap-break-word computer:text-[1.6rem]">
                            <Sentence parts={t.loan.settleSentence({ name: name(loan.customer?.name), amount: money(loanAmount), number: loan.loanNumber })} />
                            {paidNow > 0 && <> <Sentence parts={t.loan.settlePay(money(paidNow))} /></>}
                        </p>
                        {problem ? <p className="font-medium text-problem">{problem}</p> : (
                            <Sum rows={[{ label: t.loan.receiptAfter, value: amount(receiptAfter) }]} total={t.loan.loanAfter} value={money(loanAfter)} />
                        )}
                        <Split ways={ways} />
                    </div>
                </Slip>
            } end={
                <>
                    <Problem error={saving.error} isMissing={Object.keys(errors).length > 0} />
                    <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : t.loan.settleSave}</Button></Actions>
                    <Discard to={`/loans/${loan._id}`} className="mt-3 w-full" />
                </>
            }>
                <Field
                    isNeeded
                    as="select"
                    label={t.loan.settleWhich}
                    hint={`${date(receipt.date)}${t.comma}${t.payment.remaining(money(receipt.amountRemaining))}`}
                    {...register("receipt", { onChange: ({ target }) => setValue("loanAmount", most(receipts.find(({ _id }) => _id === target.value))) })}
                >
                    {receipts.map((item) => <option key={item._id} value={item._id}>{`${item.receiptNumber}${t.comma}${receiptWords(t, item)}`}</option>)}
                </Field>
                <AmountField isNeeded label={t.loan.settleAmount} error={errors.loanAmount && t.need[errors.loanAmount.message]} {...register("loanAmount", needAmount)} />
                <Ways form={form} label={t.loan.payNow} canBeEmpty />
            </TwoParts>
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

export default function LoanSettle() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const { id } = useParams();
    const loan = useData(`/loan/get-loan-by-id/${id}`, undefined, { refetchOnWindowFocus: false });
    const receipts = useUnpaid(loan.data?.customer?._id, "PAID", can(user, "MOVEMENT_VIEW"));

    return (
        <>
            <Title back={`/loans/${id}`}>{t.loan.settleTitle}</Title>
            <Loaded from={loan.data ? receipts : loan} loading={<LoadingBoxes count={2} />}>
                {() => {
                    if (!receipts.data) return <LoadingBoxes count={2} />;
                    if (!(loan.data.remainingAmount > 0) || loan.data.status === "CANCELLED") return <Message level="h2" title={t.loan.isClosed} />;
                    if (!receipts.data.length) {
                        return (
                            <Message level="h2" title={t.loan.settleNone} text={t.loan.settleNoneHint(name(loan.data.customer?.name))}>
                                {can(user, "MOVEMENT_MANAGE") && <ButtonLink className="mt-6" to={`/receipts/new?type=buy&customer=${loan.data.customer?._id}`}>{t.receipt.buy}</ButtonLink>}
                            </Message>
                        );
                    }
                    return <Form loan={loan.data} receipts={receipts.data} />;
                }}
            </Loaded>
        </>
    );
}
