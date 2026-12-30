import { useState } from "react";
import { useLanguage } from "../i18n/useLanguage.js";
import { Field } from "./Field.jsx";

// A password that can be looked at before it is saved. The backend reads the first 72 letters.
export function PasswordField(props) {
    const { t } = useLanguage();
    const [isVisible, setIsVisible] = useState(false);

    return (
        <Field
            type={isVisible ? "text" : "password"}
            dir="ltr"
            autoComplete="new-password"
            maxLength={72}
            className="rtl:pr-4 rtl:pl-24 rtl:text-right"
            end={
                <button type="button" aria-pressed={isVisible} onClick={() => setIsVisible(!isVisible)} className="absolute inset-y-0 right-1 min-w-16 rtl:right-auto rtl:left-1 rounded-box px-3 text-small font-semibold text-blue">
                    {isVisible ? t.signIn.hide : t.signIn.show}
                </button>
            }
            {...props}
        />
    );
}
