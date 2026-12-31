import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { needAmount, needChoice } from "../lib/forms.js";
import { parseAmount, today } from "../lib/format.js";
import { Button } from "./Button.jsx";
import { AmountField, Field } from "./Field.jsx";
import { Problem } from "./Problem.jsx";
import { Sheet } from "./Sheet.jsx";

function Form({ account, owners, onSaved }) {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { amount: "", date: today(), equityAccountId: owners[0]._id } });
    const saving = useSave((values) => request(`/account/add-opening-balance/${account._id}`, { method: "POST", body: { ...values, amount: parseAmount(values.amount) } }), {
        onSuccess: () => {
            toast.success(t.saved);
            onSaved();
        }
    });

    return (
        <form noValidate onSubmit={handleSubmit((values) => saving.mutate(values))}>
            <AmountField isNeeded label={t.books.howMuchInside} error={errors.amount && t.need.amount} {...register("amount", needAmount)} />
            <Field isNeeded label={t.day} type="date" max={today()} error={errors.date && t.need.choose} {...register("date", needChoice)} />
            <Field isNeeded as="select" label={t.books.whoseMoney} {...register("equityAccountId")}>
                {owners.map(({ _id, name }) => <option key={_id} value={_id}>{name}</option>)}
            </Field>
            <p className="mb-4 text-second">{t.books.openingOnce}</p>
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{saving.isPending ? t.saving : t.save}</Button>
        </form>
    );
}

// owners are the accounts with the owner's own money, because that is where the first money came from
export function OpeningBalance({ account, owners }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);

    return (
        <>
            <Button look="second" size="small" onClick={() => setIsOpen(true)}>{t.books.addOpening}</Button>
            <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={t.books.addOpening}>
                {owners.length ? <Form account={account} owners={owners} onSaved={() => setIsOpen(false)} /> : <p>{t.books.needOwner}</p>}
            </Sheet>
        </>
    );
}
