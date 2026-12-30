import { useLanguage } from "../i18n/useLanguage.js";

export function LanguageButton({ className = "" }) {
    const { t, direction, switchLanguage } = useLanguage();

    return (
        <button type="button" lang={direction === "rtl" ? "en" : "ur"} onClick={switchLanguage} className={`touch justify-end font-semibold hover:text-blue ${className}`}>
            {t.otherLanguage}
        </button>
    );
}
