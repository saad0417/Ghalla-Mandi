import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { Button, ButtonLink } from "../components/Button.jsx";
import { Entrance } from "../components/Entrance.jsx";
import { PasswordField } from "../components/PasswordField.jsx";
import { Problem } from "../components/Problem.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { setUser } from "../lib/user.js";

// Opened by the link in the "forgot password" email. What is after # is the key.
export default function ResetPassword() {
    const { t } = useLanguage();
    const { hash } = useLocation();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { register, handleSubmit, formState: { errors } } = useForm();

    const saving = useMutation({
        mutationFn: ({ newPassword }) => request("/auth/new-password", { method: "POST", body: { token: hash.slice(1), newPassword } }),
        onSuccess: async () => {
            await setUser(queryClient, false);
            toast.success(t.settings.passwordSaved);
            navigate("/sign-in", { replace: true });
        }
    });

    if (!hash || /used or expired/.test(saving.error?.message)) {
        return <Entrance title={t.signIn.oldLink} lead={t.signIn.oldLinkText}><ButtonLink to="/forgot-password" className="w-full">{t.signIn.sendAgain}</ButtonLink></Entrance>;
    }

    return (
        <Entrance title={t.signIn.newTitle} lead={t.signIn.newLead}>
            <form noValidate onSubmit={handleSubmit((values) => saving.mutate(values))}>
                <PasswordField label={t.settings.newPassword} hint={t.settings.passwordHint} error={errors.newPassword && t.need.password} {...register("newPassword", { validate: (text) => text.trim().length >= 8 })} />
                <Problem error={saving.error} />
                <Button type="submit" busy={saving.isPending} className="w-full">{saving.isPending ? t.saving : t.settings.savePassword}</Button>
            </form>
        </Entrance>
    );
}
