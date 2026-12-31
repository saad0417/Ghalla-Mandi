import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { needText } from "../lib/forms.js";
import { BankField } from "./BankField.jsx";
import { Button } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { Problem } from "./Problem.jsx";

// A saved account can only get another name
export function AccountForm({ account, onSaved }) {
    const { t } = useLanguage();
    const { register, control, handleSubmit, setValue, formState: { errors } } = useForm({ defaultValues: { name: account?.name ?? "", accountType: "ASSET", bank: "" } });
    const [accountType, bank] = useWatch({ control, name: ["accountType", "bank"] });

    const saving = useSave((values) => (account
        ? request(`/account/update-account/${account._id}`, { method: "PATCH", body: { name: values.name.trim() } })
        : request("/account/create-account", {
            method: "POST",
            body: { name: values.name.trim(), accountType: values.accountType, ...(values.accountType === "ASSET" && values.bank && { bank: values.bank }) }
        })), {
        onSuccess: (data) => {
            toast.success(t.saved);
            onSaved(data);
        }
    });

    return (
        <form noValidate onSubmit={handleSubmit((values) => saving.mutate(values))}>
            <Field isNeeded label={t.books.name} hint={t.books.nameHint} autoComplete="off" error={errors.name && t.need.write} {...register("name", needText)} />
            {!account && (
                <>
                    <Field isNeeded as="select" label={t.books.type} hint={t.books.example[accountType]} {...register("accountType")}>
                        {Object.keys(t.books.kind).map((kind) => <option key={kind} value={kind}>{t.books.kind[kind]}</option>)}
                    </Field>
                    {accountType === "ASSET" && <BankField value={bank} {...register("bank")} label={t.books.bank} hint={t.optional} onAdded={(id) => setValue("bank", id)} />}
                </>
            )}
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{saving.isPending ? t.saving : t.save}</Button>
        </form>
    );
}
