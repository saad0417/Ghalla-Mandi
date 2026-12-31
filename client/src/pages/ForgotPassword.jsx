import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Button, TextLink } from "../components/Button.jsx";
import { Entrance } from "../components/Entrance.jsx";
import { Field } from "../components/Field.jsx";
import { Problem } from "../components/Problem.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";

export default function ForgotPassword() {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm();
    const sending = useMutation({ mutationFn: ({ email }) => request("/auth/forgot-password", { method: "POST", body: { email: email.trim() } }) });
    const back = <p className="mt-4"><TextLink to="/sign-in">{t.signIn.back}</TextLink></p>;

    if (sending.isSuccess) return <Entrance title={t.signIn.sentTitle} lead={t.signIn.sentText(sending.variables.email.trim())}>{back}</Entrance>;

    return (
        <Entrance title={t.signIn.forgot} lead={t.signIn.forgotLead}>
            <form noValidate onSubmit={handleSubmit((values) => sending.mutate(values))}>
                <Field
                    isNeeded
                    label={t.signIn.email}
                    type="email"
                    dir="ltr"
                    autoComplete="username"
                    className="rtl:text-right"
                    error={errors.email && t.signIn[errors.email.message]}
                    {...register("email", {
                        required: "emailMissing",
                        pattern: { value: /^\s*\S+@\S+\.\S+\s*$/, message: "emailWrong" }
                    })}
                />
                <Problem error={sending.error} />
                <Button type="submit" busy={sending.isPending} className="w-full">{sending.isPending ? t.signIn.sending : t.signIn.send}</Button>
            </form>
            {back}
        </Entrance>
    );
}
