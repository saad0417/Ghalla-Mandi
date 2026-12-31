import { useForm } from "react-hook-form";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { needText } from "../lib/forms.js";
import { Button } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { Problem } from "./Problem.jsx";

export default function BankForm({ bank, onSaved }) {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { bankName: bank?.bankName, branchName: bank?.branchName, branchCode: bank?.branchCode } });
    const saving = useSave((body) => (bank
        ? request(`/bank/update-bank/${bank._id}`, { method: "PATCH", body })
        : request("/bank/create-bank", { method: "POST", body })), { onSuccess: onSaved });

    const errorOf = (name) => errors[name] && t.need[errors[name].message];

    // It can be opened from inside another form, which must not be sent too
    const submit = (event) => {
        event.stopPropagation();
        handleSubmit((values) => saving.mutate({ ...values, bankName: values.bankName.trim() }))(event);
    };

    return (
        <form noValidate onSubmit={submit}>
            <Field isNeeded label={t.bank.name} error={errorOf("bankName")} {...register("bankName", needText)} />
            <Field label={t.bank.branch} {...register("branchName")} />
            <Field isNeeded label={t.bank.code} hint={t.bank.codeHint} inputMode="numeric" maxLength={4} dir="ltr" className="rtl:text-right" error={errorOf("branchCode")} {...register("branchCode", { validate: (code) => /^\d{4}$/.test(code) || "fourDigits" })} />
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{t.save}</Button>
        </form>
    );
}
