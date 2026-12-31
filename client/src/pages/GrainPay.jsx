import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { Button } from "../components/Button.jsx";
import { AmountField } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title, TwoParts } from "../components/Page.jsx";
import { Problem } from "../components/Problem.jsx";
import { Facts } from "../components/Rows.jsx";
import { Sentence } from "../components/Sentence.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { Split, Ways } from "../components/Ways.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { newKey, useData, useSave } from "../lib/data.js";
import { moveOnEnter, needAmount, toBreakdowns, totalOf, useLeave } from "../lib/forms.js";
import { amount, money, name, parseAmount, today } from "../lib/format.js";
import { shareAmount } from "../lib/receipt.js";

const cents = (value) => Math.round(value * 100);

// The customer sold us grain and still has to pay us. The grain pays that first, and the rest can be paid to the customer now.
function Form({ receipt, total, owed }) {
    const { t, date } = useLanguage();
    const [key] = useState(newKey);
    const form = useForm({ defaultValues: { amount: amount(Math.min(total, receipt.amountRemaining)), whole: "", ways: [] } });
    const { register, control, handleSubmit, formState: { errors, isDirty } } = form;
    const [text, ways] = useWatch({ control, name: ["amount", "ways"] });

    const cut = parseAmount(text) || 0;
    const paidNow = totalOf(ways);
    const stillToPay = (cents(total) - cents(cut)) / 100;
    const receiptAfter = (cents(receipt.amountRemaining) - cents(cut) - cents(paidNow)) / 100;
    const problem = stillToPay < 0 ? t.grainPay.tooMuch(money(total)) : receiptAfter < 0 ? t.loan.tooMuchReceipt(money(receipt.amountRemaining)) : "";

    const wordsOf = ({ type, number }) => ({ LOAN: t.payment.loan(number), INVENTORY_MOVEMENT: t.payment.receipt(number), BALANCE: t.grainPay.balance })[type];
    const { parts } = shareAmount(cut, owed.map((item, index) => ({ _id: index, amountRemaining: item.amount })));

    const back = `/receipts/${receipt._id}`;
    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave((values) => request(`/inv/settle-from-grain/${receipt._id}`, {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: { amount: cut, breakdowns: toBreakdowns(values.ways) }
    }), {
        onSuccess: () => {
            toast.success(t.saved);
            leave(back, { replace: true });
        }
    });

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={handleSubmit((values) => { if (!problem) saving.mutate(values); })}>
            <TwoParts paper={
                <Slip kind={t.payment.receipt(receipt.receiptNumber)} day={date(today())}>
                    <div aria-live="polite">
                        <p className="mb-5 text-name leading-snug wrap-break-word computer:text-[1.6rem]">
                            <Sentence parts={t.grainPay.sentence({ name: name(receipt.customer?.name), amount: money(cut) })} />
                            {paidNow > 0 && <> <Sentence parts={t.loan.settlePay(money(paidNow))} /></>}
                        </p>
                        {problem ? <p className="font-medium text-problem">{problem}</p> : (
                            <Sum
                                rows={[
                                    ...parts.map(({ id, amount: part }) => ({ label: part === owed[id].amount ? t.payment.clears(wordsOf(owed[id])) : t.payment.partOf(wordsOf(owed[id])), value: amount(part) })),
                                    { label: t.grainPay.stillToPay, value: amount(stillToPay) }
                                ]}
                                total={t.grainPay.youStillPay}
                                value={money(receiptAfter)}
                            />
                        )}
                        <Split ways={ways} />
                    </div>
                </Slip>
            } end={
                <>
                    <Problem error={saving.error} isMissing={Object.keys(errors).length > 0} />
                    <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : t.save}</Button></Actions>
                    <Discard to={back} className="mt-3 w-full" />
                </>
            }>
                <h2 className="mb-2 text-name font-bold">{t.grainPay.hasToPay({ name: name(receipt.customer?.name), amount: money(total) })}</h2>
                <div className="mb-6"><Facts rows={owed.map((item) => [wordsOf(item), amount(item.amount), item._id ?? item.type])} /></div>
                <AmountField isNeeded label={t.grainPay.amount} hint={t.grainPay.worth(money(receipt.amountRemaining))} error={errors.amount && t.need[errors.amount.message]} {...register("amount", needAmount)} />
                <Ways form={form} label={t.loan.payNow} canBeEmpty />
            </TwoParts>
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

export default function GrainPay() {
    const { t } = useLanguage();
    const { id } = useParams();
    const receipt = useData(`/inv/get-movement-by-id/${id}`, undefined, { refetchOnWindowFocus: false });
    const outstanding = useData(`/inv/get-outstanding/${id}`, undefined, { refetchOnWindowFocus: false, staleTime: 0 });
    const loading = <LoadingBoxes count={2} />;

    return (
        <>
            <Title back={`/receipts/${id}`}>{t.grainPay.title}</Title>
            <Loaded from={receipt.data ? outstanding : receipt} loading={loading}>
                {() => {
                    if (!outstanding.data) return loading;
                    if (receipt.data.status !== "POSTED" || !(receipt.data.amountRemaining > 0)) return <Message level="h2" title={t.grainPay.isPaid} />;
                    if (!(outstanding.data.total > 0)) return <Message level="h2" title={t.grainPay.nothing(name(receipt.data.customer?.name))} />;
                    return <Form receipt={receipt.data} {...outstanding.data} />;
                }}
            </Loaded>
        </>
    );
}
