import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { Button, TextButton } from "./Button.jsx";
import { PasswordField } from "./PasswordField.jsx";
import { Problem } from "./Problem.jsx";
import { Sheet } from "./Sheet.jsx";

function Form({ path, asksOld, hint, onSaved }) {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm();
    const saving = useSave((body) => request(path, { method: "PATCH", body }), {
        onSuccess: () => {
            toast.success(t.settings.passwordSaved);
            onSaved();
        }
    });

    // It can be opened from inside the form of a person, which must not be sent too
    const submit = (event) => {
        event.stopPropagation();
        handleSubmit((values) => saving.mutate(values))(event);
    };

    return (
        <form noValidate onSubmit={submit}>
            <p className="mb-5 text-second">{hint}</p>
            {asksOld && <PasswordField label={t.settings.oldPassword} autoComplete="current-password" error={errors.oldPassword && t.need.write} {...register("oldPassword", { required: true })} />}
            <PasswordField label={t.settings.newPassword} hint={t.settings.passwordHint} error={errors.newPassword && t.need.password} {...register("newPassword", { validate: (text) => text.trim().length >= 8 })} />
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{saving.isPending ? t.saving : t.settings.savePassword}</Button>
        </form>
    );
}

// My own password (asksOld), or a new one for somebody else
export function NewPassword({ button, ...props }) {
    const [isOpen, setIsOpen] = useState(false);
    const open = () => setIsOpen(true);

    return (
        <>
            {props.asksOld ? <Button look="second" onClick={open}>{button}</Button> : <TextButton onClick={open}>{button}</TextButton>}
            <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={button}><Form {...props} onSaved={() => setIsOpen(false)} /></Sheet>
        </>
    );
}
