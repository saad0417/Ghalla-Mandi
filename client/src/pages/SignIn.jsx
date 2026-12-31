import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Navigate, useLocation } from "react-router";
import { Button, TextLink } from "../components/Button.jsx";
import { Entrance } from "../components/Entrance.jsx";
import { Field } from "../components/Field.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { setUser, useUser } from "../lib/user.js";

const problemWords = (t, { status }) => ({
    0: t.problem.noConnection,
    401: t.signIn.wrong,
    403: t.signIn.stopped,
    429: t.signIn.tooMany
})[status] ?? t.problem.server;

export default function SignIn() {
    const { t } = useLanguage();
    const { state } = useLocation();
    const queryClient = useQueryClient();
    const { data: user } = useUser();
    const [isVisible, setIsVisible] = useState(false);
    const { register, handleSubmit, formState: { errors } } = useForm();

    const signIn = useMutation({
        mutationFn: ({ email, password }) => request("/auth/login", { method: "POST", body: { email: email.trim(), password } }),
        onSuccess: (data) => setUser(queryClient, data.user)
    });

    if (user) return <Navigate to={state?.from ?? "/today"} replace />;

    // Errors are saved as keys, so they change with the language
    const errorOf = (name) => errors[name] && t.signIn[errors[name].message];

    return (
        <Entrance title={t.signIn.title} lead={t.signIn.lead}>
            <form noValidate onSubmit={handleSubmit((values) => signIn.mutate(values))}>
                <Field
                    isNeeded
                    label={t.signIn.email}
                    type="email"
                    dir="ltr"
                    autoComplete="username"
                    className="rtl:text-right"
                    error={errorOf("email")}
                    {...register("email", {
                        required: "emailMissing",
                        pattern: { value: /^\s*\S+@\S+\.\S+\s*$/, message: "emailWrong" }
                    })}
                />
                <Field
                    isNeeded
                    label={t.signIn.password}
                    type={isVisible ? "text" : "password"}
                    dir="ltr"
                    autoComplete="current-password"
                    className="rtl:pr-4 rtl:pl-24 rtl:text-right"
                    error={errorOf("password")}
                    end={
                        <button type="button" aria-pressed={isVisible} onClick={() => setIsVisible(!isVisible)} className="absolute inset-y-0 right-1 min-w-16 rtl:right-auto rtl:left-1 rounded-box px-3 text-small font-semibold text-blue">
                            {isVisible ? t.signIn.hide : t.signIn.show}
                        </button>
                    }
                    {...register("password", { required: "passwordMissing" })}
                />
                <p role="alert" className="mb-3 text-problem empty:hidden">{signIn.error && problemWords(t, signIn.error)}</p>
                <Button type="submit" busy={signIn.isPending} className="w-full">{signIn.isPending ? t.signIn.wait : t.signIn.button}</Button>
            </form>
            <p className="mt-4"><TextLink to="/forgot-password">{t.signIn.forgot}</TextLink></p>
        </Entrance>
    );
}
