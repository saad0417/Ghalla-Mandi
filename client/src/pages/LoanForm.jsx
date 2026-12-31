import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useOutletContext, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { Button, TextButton } from "../components/Button.jsx";
import { CustomerPicker } from "../components/CustomerPicker.jsx";
import { AmountField, Choice, Field } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { LoadingBoxes } from "../components/Loading.jsx";
import { Actions, Title, TwoParts } from "../components/Page.jsx";
import { Problem } from "../components/Problem.jsx";
import { Sentence } from "../components/Sentence.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { Split, Ways } from "../components/Ways.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { extraClass } from "../lib/box.js";
import { newKey, useData, useGrains, useSave } from "../lib/data.js";
import { moveOnEnter, needAmount, needChoice, newWay, toBreakdowns, totalOf, useLeave } from "../lib/forms.js";
import { amount, money, name, parseAmount, today } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { afterWords } from "../lib/words.js";

function Form({ customer: first }) {
    const { t, date } = useLanguage();
    const [key] = useState(newKey);
    const { data: grains = [] } = useGrains();
    const form = useForm({ defaultValues: { customer: first, whole: "", ways: [newWay({ chequeDate: today() })], interest: "NO", interestType: "PERCENT", interestValue: "", dueDate: "", expectedSettlementProduct: "", loanDate: today(), notes: "" } });
    const { register, control, handleSubmit, getValues, formState: { errors, isDirty } } = form;
    const [customer, ways, loanDate, interest, interestType, interestValue] = useWatch({ control, name: ["customer", "ways", "loanDate", "interest", "interestType", "interestValue"] });
    const [isMoreOpen, setIsMoreOpen] = useState(false);

    const total = totalOf(ways);
    const isPercent = interestType === "PERCENT";
    const written = (interest === "YES" && parseAmount(interestValue)) || 0;
    const interestAmount = Math.round(isPercent ? total * written : written * 100) / 100;
    const toReturn = Math.round((total + interestAmount) * 100) / 100;
    const balance = customer && Math.round((customer.currentBalance + toReturn) * 100) / 100;
    const words = (error) => error && t.need[error.message];

    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave((values) => request("/loan/create-loan", {
        method: "POST",
        headers: { "Idempotency-Key": key },
        body: {
            customer: values.customer._id,
            loanDate: values.loanDate,
            principalAmount: totalOf(values.ways),
            interestAmount,
            breakdowns: toBreakdowns(values.ways),
            ...(values.dueDate && { dueDate: values.dueDate }),
            ...(values.expectedSettlementProduct && { expectedSettlementProduct: values.expectedSettlementProduct }),
            notes: values.notes
        }
    }), {
        onSuccess: ({ _id }) => {
            toast.success(t.loan.savedDone, { description: `${name(customer.name)}${t.comma}${money(total)}` });
            leave(`/loans/${_id}`, { replace: true, state: { isNew: true } });
        }
    });

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={handleSubmit((values) => saving.mutate(values))}>
            <TwoParts paper={
                <Slip kind={t.ticket.LOAN} day={loanDate && date(loanDate)}>
                    <div aria-live="polite">
                        {total > 0 ? (
                            <>
                                <p className="mb-5 text-name leading-snug wrap-break-word computer:text-[1.6rem]"><Sentence parts={t.loan.sentence({ amount: money(total), name: customer && name(customer.name) })} /></p>
                                <Sum
                                    rows={interestAmount ? [{ label: t.loan.given, value: amount(total) }, { label: isPercent ? t.loan.interestOf(interestValue) : t.loan.interestAsk, value: `+ ${amount(interestAmount)}` }] : []}
                                    total={t.loan.toReturn}
                                    value={money(toReturn)}
                                />
                                <Split ways={ways} />
                                {Number.isFinite(balance) && <p className="mt-2 text-second">{afterWords(t, customer.name, balance)}</p>}
                                {balance > customer?.creditLimit && <p className="mt-2 font-medium text-problem">{t.payment.overLimit(money(customer.creditLimit))}</p>}
                            </>
                        ) : <p className="py-2 text-second">{t.loan.previewHint}</p>}
                    </div>
                </Slip>
            } end={
                <>
                    <Problem error={saving.error} isMissing={Object.keys(errors).length > 0} />
                    <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : t.loan.save}</Button></Actions>
                    <Discard to="/loans" className="mt-3 w-full" />
                </>
            }>
                <Controller name="customer" control={control} rules={needChoice} render={({ field }) => (
                    <CustomerPicker isNeeded ref={field.ref} label={t.loan.whoTo} value={field.value} onChange={field.onChange} error={words(errors.customer)} />
                )} />
                <Ways form={form} label={t.howMuch} />
                <Choice isNeeded label={t.loan.interestAsk} options={["NO", "YES"].map((value) => ({ value, text: t.loan.interest[value] }))} {...register("interest")} />
                {interest === "YES" && (
                    <div className="arrive grid gap-x-4 computer:grid-cols-2">
                        <Field isNeeded as="select" label={t.loan.interestType} {...register("interestType")}>
                            {["PERCENT", "RUPEES"].map((kind) => <option key={kind} value={kind}>{t.loan.interestIn[kind]}</option>)}
                        </Field>
                        <AmountField isNeeded label={isPercent ? t.loan.interestPercent : t.loan.interestMoney} hint={t.loan.interestHint} error={words(errors.interestValue)} {...register("interestValue", needAmount)} />
                    </div>
                )}
                <Field label={t.loan.dueDate} type="date" min={loanDate} hint={t.optional} error={words(errors.dueDate)} {...register("dueDate", { validate: (day) => !day || day >= getValues("loanDate") || "dueDate" })} />
                {isMoreOpen ? (
                    <div className="arrive">
                        <Field key={grains.length} as="select" label={t.loan.grain} hint={t.optional} {...register("expectedSettlementProduct")}>
                            <option value="">{t.choose}</option>
                            {grains.filter(({ isActive }) => isActive).map(({ _id, productName, unitOfMeasurement }) => <option key={_id} value={_id}>{t.grain.withUnit({ name: productName, unit: t.unit[unitOfMeasurement] })}</option>)}
                        </Field>
                        <Field isNeeded label={t.loan.day} type="date" max={today()} error={words(errors.loanDate)} {...register("loanDate", needChoice)} />
                        <Field as="textarea" rows={2} label={t.notes} {...register("notes")} />
                    </div>
                ) : <TextButton className={`mb-6 ${extraClass}`} onClick={() => setIsMoreOpen(true)}>{t.loan.more}</TextButton>}
            </TwoParts>
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

export default function LoanForm() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const id = params.get("customer");
    const customer = useData(`/cust/getCustomerById/${id}`, undefined, { enabled: Boolean(id) && can(user, "CUSTOMER_VIEW"), refetchOnWindowFocus: false });

    return (
        <>
            <Title back="/loans">{t.loan.give}</Title>
            {customer.isLoading ? <LoadingBoxes /> : <Form customer={customer.data ?? null} />}
        </>
    );
}
