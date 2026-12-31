import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useOutletContext, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { Button, TextButton } from "../components/Button.jsx";
import { CustomerPicker } from "../components/CustomerPicker.jsx";
import { Choice, Field } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes, LoadingRows } from "../components/Loading.jsx";
import { Actions, Title, TwoParts } from "../components/Page.jsx";
import { PickOpen } from "../components/PickOpen.jsx";
import { Problem } from "../components/Problem.jsx";
import { Sentence } from "../components/Sentence.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { Split, Ways } from "../components/Ways.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { extraClass } from "../lib/box.js";
import { newKey, useData, useOpenLoans, useSave, useUnpaid } from "../lib/data.js";
import { moveOnEnter, needChoice, newWay, toBreakdowns, totalOf, useLeave } from "../lib/forms.js";
import { amount, money, name, today } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { shareAmount } from "../lib/receipt.js";
import { afterWords } from "../lib/words.js";

function Form({ start, back }) {
    const { t, date } = useLanguage();
    const user = useOutletContext();
    const [key] = useState(newKey);
    const form = useForm({
        defaultValues: {
            direction: start.direction,
            customer: start.customer,
            whole: "",
            ways: [newWay({ method: start.method, chequeDate: today(), amount: start.amount ? amount(start.amount) : "" })],
            purpose: "",
            date: today(),
            notes: ""
        }
    });
    const { register, control, handleSubmit, setValue, formState: { errors, isDirty, dirtyFields } } = form;
    const [direction, customer, ways, purpose, day] = useWatch({ control, name: ["direction", "customer", "ways", "purpose", "date"] });
    const [chosen, setChosen] = useState(start.target && [start.target]); // nothing chosen yet means all of them
    const [isMoreOpen, setIsMoreOpen] = useState(false);
    const [isTried, setIsTried] = useState(false);
    const [isPurposeOpen, setIsPurposeOpen] = useState(false); // the app chooses, the oldest receipts first
    const isReceived = direction === "RECEIVED";

    const receipts = useUnpaid(customer?._id, direction, can(user, "MOVEMENT_VIEW"));
    const loans = useOpenLoans(customer?._id, isReceived && can(user, "LOAN_VIEW"));
    const isLoading = receipts.isLoading || loans.isLoading;

    const purposes = [
        receipts.data?.length && "RECEIPT_SETTLEMENT",
        isReceived && loans.data?.length && "LOAN_REPAYMENT",
        "ON_ACCOUNT",
        "ADVANCE"
    ].filter(Boolean);
    const suggested = start.isLoan && purposes.includes("LOAN_REPAYMENT") ? "LOAN_REPAYMENT" : purposes[0];
    const isFitting = purposes.includes(purpose);

    useEffect(() => {
        if (!isLoading && (!isFitting || !dirtyFields.purpose)) setValue("purpose", suggested);
    }, [isLoading, isFitting, suggested, dirtyFields.purpose, setValue]);

    const total = totalOf(ways);
    const open = { RECEIPT_SETTLEMENT: receipts.data, LOAN_REPAYMENT: loans.data?.map((loan) => ({ ...loan, amountRemaining: loan.remainingAmount })) }[purpose] ?? [];
    const picked = open.map(({ _id }) => _id).filter((id) => !chosen || chosen.includes(id));
    const { parts, left } = shareAmount(total, open.filter(({ _id }) => picked.includes(_id)));
    const isMissing = open.length > 0 && !picked.length;

    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave((values) => request("/payment/create-payment", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: {
            customer: values.customer._id,
            direction: values.direction,
            purpose: values.purpose,
            date: values.date,
            totalAmount: totalOf(values.ways),
            breakdowns: toBreakdowns(values.ways),
            allocations: parts.map(({ id, amount: part }) => (values.purpose === "LOAN_REPAYMENT" ? { targetType: "LOAN", loan: id, amount: part } : { targetType: "INVENTORY_MOVEMENT", inventoryMovement: id, amount: part })),
            notes: values.notes
        }
    }), {
        onSuccess: ({ _id }) => {
            toast.success(t.payment.savedDone, { description: `${name(customer.name)}${t.comma}${money(total)}` });
            leave(`/payments/${_id}`, { replace: true, state: { isNew: true } });
        }
    });
    const save = (event) => {
        setIsTried(true);
        return handleSubmit((values) => { if (!isMissing && !isLoading) saving.mutate(values); })(event);
    };

    // Other receipts belong to another customer or direction
    const startAgain = () => setChosen(null);
    const balance = customer && Math.round((customer.currentBalance + (isReceived ? -total : total)) * 100) / 100;
    const sentence = { amount: money(total), name: customer && name(customer.name) };

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={save}>
            <TwoParts paper={
                <Slip kind={t.ticket[direction]} day={day && date(day)}>
                    <div aria-live="polite">
                        {total > 0 ? (
                            <>
                                <p className="mb-5 text-name leading-snug wrap-break-word computer:text-[1.6rem]"><Sentence parts={isReceived ? t.payment.sentenceReceived(sentence) : t.payment.sentencePaid(sentence)} /></p>
                                <Sum
                                    rows={[
                                        ...parts.map(({ id, amount: part }) => {
                                            const { receiptNumber, loanNumber, amountRemaining } = open.find(({ _id }) => _id === id);
                                            const number = receiptNumber ?? loanNumber;
                                            return { label: part === amountRemaining ? t.payment.clears(number) : t.payment.partOf(number), value: amount(part) };
                                        }),
                                        { label: t.payment.leftOver, value: amount(left), isHidden: !parts.length || !left }
                                    ]}
                                    total={isReceived ? t.payment.youReceived : t.payment.youPaid}
                                    value={money(total)}
                                />
                                <Split ways={ways} />
                                {Number.isFinite(balance) && <p className="mt-2 text-second">{afterWords(t, customer.name, balance)}</p>}
                                {!isReceived && balance > customer?.creditLimit && <p className="mt-2 font-medium text-problem">{t.payment.overLimit(money(customer.creditLimit))}</p>}
                            </>
                        ) : <p className="py-2 text-second">{t.payment.previewHint}</p>}
                    </div>
                </Slip>
            } end={
                <>
                    <Problem error={saving.error} isMissing={Object.keys(errors).length > 0 || (isTried && isMissing)} />
                    <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : t.payment.save}</Button></Actions>
                    <Discard to={back} className="mt-3 w-full" />
                </>
            }>
                {start.isAsked && <Choice isNeeded label={t.payment.receiveOrPay} options={[{ value: "RECEIVED", text: t.payment.receive }, { value: "PAID", text: t.payment.pay }]} {...register("direction", { onChange: startAgain })} />}
                <Controller name="customer" control={control} rules={needChoice} render={({ field }) => (
                    <CustomerPicker isNeeded ref={field.ref} label={isReceived ? t.payment.whoFrom : t.payment.whoTo} value={field.value} onChange={(value) => { startAgain(); field.onChange(value); }} error={errors.customer && t.need[errors.customer.message]} />
                )} />
                <Ways form={form} label={t.howMuch} />
                {customer && (isLoading ? <LoadingRows count={2} /> : !isPurposeOpen ? (
                    <p className="arrive mb-3 flex flex-wrap items-center gap-x-4">
                        <span><span className="font-semibold">{t.payment.whatFor}</span> {t.purpose[purpose]}</span>
                        <TextButton onClick={() => setIsPurposeOpen(true)}>{t.change}</TextButton>
                    </p>
                ) : (
                    <div className="arrive">
                        <Choice isNeeded label={t.payment.whatFor} options={purposes.map((value) => ({ value, text: t.purpose[value] }))} {...register("purpose", { onChange: startAgain })} />
                        {open.length > 0 && (
                            <PickOpen
                                label={purpose === "LOAN_REPAYMENT" ? t.payment.whichLoans : t.payment.whichReceipts}
                                items={open}
                                picked={picked}
                                onPick={setChosen}
                                parts={parts}
                                error={isTried && isMissing && t.need.receipts}
                            />
                        )}
                    </div>
                ))}
                {isMoreOpen ? (
                    <div className="arrive">
                        <Field isNeeded label={t.day} type="date" max={today()} error={errors.date && t.need[errors.date.message]} {...register("date", needChoice)} />
                        <Field as="textarea" rows={2} label={t.notes} {...register("notes")} />
                    </div>
                ) : <TextButton className={`mb-6 ${extraClass}`} onClick={() => setIsMoreOpen(true)}>{t.payment.more}</TextButton>}
            </TwoParts>
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

// From a receipt or a loan the form opens with what is left to pay
export default function PaymentForm() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const [customerId, receiptId, loanId] = ["customer", "receipt", "loan"].map((key) => params.get(key));
    const customer = useData(`/cust/getCustomerById/${customerId}`, undefined, { enabled: Boolean(customerId) && can(user, "CUSTOMER_VIEW"), refetchOnWindowFocus: false });
    const receipt = useData(`/inv/get-movement-by-id/${receiptId}`, undefined, { enabled: Boolean(receiptId), refetchOnWindowFocus: false });
    const loan = useData(`/loan/get-loan-by-id/${loanId}`, undefined, { enabled: Boolean(loanId), refetchOnWindowFocus: false });
    const type = { received: t.payment.receive, paid: t.payment.pay }[params.get("type")];
    const loading = <LoadingBoxes count={4} />;
    const back = receiptId ? `/receipts/${receiptId}` : loanId ? `/loans/${loanId}` : "/payments";
    const target = receiptId ? receipt : loanId ? loan : { data: null };

    return (
        <>
            <Title back={back}>{type ?? t.payment.new}</Title>
            {customer.isLoading ? loading : (
                <Loaded from={target} loading={loading}>
                    {(data) => (
                        <Form back={back} start={{
                            isAsked: !type,
                            direction: params.get("type") === "paid" ? "PAID" : "RECEIVED",
                            customer: customer.data ?? data?.customer ?? null,
                            target: data?._id,
                            isLoan: Boolean(loanId),
                            method: ["CHEQUE", "BANK_TRANSFER"].find((method) => method === params.get("method")) ?? "CASH",
                            amount: data?.amountRemaining ?? data?.remainingAmount
                        }} />
                    )}
                </Loaded>
            )}
        </>
    );
}
