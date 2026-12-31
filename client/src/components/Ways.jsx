import { useFieldArray, useWatch } from "react-hook-form";
import { useLanguage } from "../i18n/useLanguage.js";
import { extraClass } from "../lib/box.js";
import { needAmount, needChoice, needText, newWay } from "../lib/forms.js";
import { today } from "../lib/format.js";
import { BankField } from "./BankField.jsx";
import { TextButton } from "./Button.jsx";
import { AmountField, Choice, Field } from "./Field.jsx";

function Way({ index, form: { register, setValue, control, formState: { errors } }, label, onRemove }) {
    const { t } = useLanguage();
    const way = useWatch({ control, name: `ways.${index}` });
    const name = (field) => `ways.${index}.${field}`;
    const errorOf = (field) => errors.ways?.[index]?.[field] && t.need[errors.ways[index][field].message];

    // Made only when it is shown. A box that is registered is also checked, even if nobody can see it.
    const showBank = () => (
        <BankField
            value={way.bank}
            error={errorOf("bank")}
            {...register(name("bank"), needChoice)}
            onAdded={(id) => setValue(name("bank"), id, { shouldValidate: true })}
        />
    );

    return (
        <div className={index ? "border-t border-line pt-5" : ""}>
            <AmountField label={label} error={errorOf("amount")} {...register(name("amount"), needAmount)} />
            <Choice
                label={t.payment.how}
                columns="grid-cols-3"
                options={["CASH", "CHEQUE", "BANK_TRANSFER"].map((value) => ({ value, text: t.method[value] }))}
                {...register(name("method"))}
            />
            {way.method === "CHEQUE" && (
                <>
                    <div className="grid gap-x-4 computer:grid-cols-2">
                        <Field label={t.cheque.number} dir="ltr" inputMode="numeric" autoComplete="off" className="rtl:text-right" error={errorOf("chequeNumber")} {...register(name("chequeNumber"), needText)} />
                        <Field label={t.cheque.date} type="date" error={errorOf("chequeDate")} {...register(name("chequeDate"), needChoice)} />
                    </div>
                    {showBank()}
                    <Field label={t.cheque.holder} autoComplete="off" error={errorOf("accountHolderName")} {...register(name("accountHolderName"), needText)} />
                </>
            )}
            {way.method === "BANK_TRANSFER" && (
                <>
                    {showBank()}
                    <Field label={t.payment.transferNumber} dir="ltr" autoComplete="off" className="rtl:text-right" error={errorOf("transactionId")} {...register(name("transactionId"), needText)} />
                </>
            )}
            {onRemove && <TextButton className="-mt-2 mb-3" onClick={onRemove}>{t.remove}</TextButton>}
        </div>
    );
}

// The money of one payment: cash, cheque and bank can be mixed. The form keeps them in "ways".
export function Ways({ form, label, canBeEmpty }) {
    const { t } = useLanguage();
    const { fields, append, remove } = useFieldArray({ control: form.control, name: "ways" });

    return (
        <>
            {fields.map(({ id }, index) => (
                <Way key={id} index={index} form={form} label={label} onRemove={fields.length > 1 || canBeEmpty ? () => remove(index) : undefined} />
            ))}
            <TextButton className={`me-2.5 mb-6 ${extraClass}`} onClick={() => append(newWay({ chequeDate: today() }))}>{fields.length ? t.payment.addWay : t.payment.addMoney}</TextButton>
        </>
    );
}
