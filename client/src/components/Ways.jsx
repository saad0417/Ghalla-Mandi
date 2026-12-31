import { useFieldArray, useWatch } from "react-hook-form";
import { useLanguage } from "../i18n/useLanguage.js";
import { extraClass } from "../lib/box.js";
import { needAmount, needChoice, needText, newWay, totalOf } from "../lib/forms.js";
import { amount, money, parseAmount, today } from "../lib/format.js";
import { BankField } from "./BankField.jsx";
import { TextButton } from "./Button.jsx";
import { AmountField, Choice, Field } from "./Field.jsx";

function Way({ index, form: { register, setValue, control, formState: { errors } }, title, label, onAmount, onRemove }) {
    const { t } = useLanguage();
    const way = useWatch({ control, name: `ways.${index}` });
    const name = (field) => `ways.${index}.${field}`;
    const errorOf = (field) => errors.ways?.[index]?.[field] && t.need[errors.ways[index][field].message];

    // Made only when it is shown. A box that is registered is also checked, even if nobody can see it.
    const showBank = () => (
        <BankField
            isNeeded
            value={way.bank}
            error={errorOf("bank")}
            {...register(name("bank"), needChoice)}
            onAdded={(id) => setValue(name("bank"), id, { shouldValidate: true })}
        />
    );

    return (
        <div className={title ? "mb-4 rounded-panel border-[1.5px] border-line px-4 pt-3 pb-1" : ""}>
            {title && <h2 className="mb-2 flex min-h-11 items-center justify-between gap-4 text-name font-bold">{title}<TextButton look="problem" onClick={onRemove}>{t.remove}</TextButton></h2>}
            <AmountField isNeeded label={label} error={errorOf("amount")} {...register(name("amount"), { ...needAmount, onChange: onAmount })} />
            <Choice
                isNeeded
                label={t.payment.how}
                columns="grid-cols-3"
                options={["CASH", "CHEQUE", "BANK_TRANSFER"].map((value) => ({ value, text: t.method[value] }))}
                {...register(name("method"))}
            />
            {way.method === "CHEQUE" && (
                <>
                    <div className="grid gap-x-4 computer:grid-cols-2">
                        <Field isNeeded label={t.cheque.number} dir="ltr" inputMode="numeric" autoComplete="off" className="rtl:text-right" error={errorOf("chequeNumber")} {...register(name("chequeNumber"), needText)} />
                        <Field isNeeded label={t.cheque.date} type="date" error={errorOf("chequeDate")} {...register(name("chequeDate"), needChoice)} />
                    </div>
                    {showBank()}
                    <Field isNeeded label={t.cheque.holder} autoComplete="off" error={errorOf("accountHolderName")} {...register(name("accountHolderName"), needText)} />
                </>
            )}
            {way.method === "BANK_TRANSFER" && (
                <>
                    {showBank()}
                    <Field isNeeded label={t.payment.transferNumber} dir="ltr" autoComplete="off" className="rtl:text-right" error={errorOf("transactionId")} {...register(name("transactionId"), needText)} />
                </>
            )}
            {onRemove && !title && <TextButton look="problem" className="-mt-2 mb-3" onClick={onRemove}>{t.remove}</TextButton>}
        </div>
    );
}

const cents = (text) => Math.round((parseAmount(text) || 0) * 100);
const written = (value) => (value > 0 ? amount(value / 100) : "");

// The money of one payment. It can be split into parts: some in cash, some by cheque, the rest by bank.
// The whole amount is written once, and the last part always gets what the other parts leave.
export function Ways({ form, label, canBeEmpty }) {
    const { t } = useLanguage();
    const { control, register, getValues, setValue, trigger, formState: { errors, isSubmitted } } = form;
    const { fields, append, replace } = useFieldArray({ control, name: "ways" });
    const isSplit = fields.length > 1;

    // Writing in the last part changes the one before it
    const shareRest = (index) => {
        const ways = getValues("ways");
        const whole = cents(getValues("whole"));
        if (!whole || ways.length < 2) return;

        const last = ways.length - 1;
        const rest = index === last ? last - 1 : last;
        const others = ways.reduce((sum, way, at) => (at === rest ? sum : sum + cents(way.amount)), 0);

        setValue(`ways.${rest}.amount`, written(whole - others), { shouldDirty: true, shouldValidate: isSubmitted });
        if (isSubmitted) trigger("whole");
    };

    // Starts with two halves
    const split = () => {
        const [first] = getValues("ways");
        const whole = cents(first.amount);
        const half = Math.round(whole / 200) * 100;

        setValue("whole", first.amount);
        replace([{ ...first, amount: written(half) }, newWay({ method: first.method === "CASH" ? "CHEQUE" : "CASH", chequeDate: today(), amount: written(whole - half) })]);
    };

    const remove = (index) => {
        const ways = getValues("ways").filter((way, at) => at !== index);
        if (ways.length === 1) ways[0].amount = getValues("whole") || ways[0].amount;
        replace(ways);
        shareRest(-1);
    };

    const checkWhole = (text) => cents(text) > 0 && cents(text) === Math.round(totalOf(getValues("ways")) * 100) || "parts";

    return (
        <>
            {isSplit && <AmountField isNeeded label={label} error={errors.whole && t.need[errors.whole.message]} {...register("whole", { validate: checkWhole, onChange: () => shareRest(-1) })} />}
            {fields.map(({ id }, index) => (
                <Way
                    key={id}
                    index={index}
                    form={form}
                    title={isSplit && t.payment.part(index + 1)}
                    label={isSplit ? t.amount : label}
                    onAmount={() => shareRest(index)}
                    onRemove={isSplit || canBeEmpty ? () => remove(index) : undefined}
                />
            ))}
            {!fields.length && <TextButton className={`me-2.5 mb-6 ${extraClass}`} onClick={() => append(newWay({ chequeDate: today() }))}>{t.payment.addMoney}</TextButton>}
            {fields.length === 1 && <TextButton className={`me-2.5 mb-6 ${extraClass}`} onClick={split}>{t.payment.split}</TextButton>}
            {isSplit && <TextButton className={`me-2.5 mb-6 ${extraClass}`} onClick={() => append(newWay({ chequeDate: today() }))}>{t.payment.addPart}</TextButton>}
        </>
    );
}

// The parts in words, for the paper beside the form
export function Split({ ways }) {
    const { t } = useLanguage();
    const parts = ways.filter((way) => cents(way.amount) > 0);

    if (parts.length < 2) return null;

    return <p className="mt-2">{parts.map((way) => `${t.method[way.method]} ${money(cents(way.amount) / 100)}`).join(t.comma)}</p>;
}
