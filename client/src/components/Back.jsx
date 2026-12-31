import { useNavigate } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { stepsBack } from "../lib/places.js";
import { ButtonLink } from "./Button.jsx";

// Goes to the page the person came from. "to" is for a page that was opened directly.
function BackLink({ to, ...props }) {
    const navigate = useNavigate();

    const goBack = (event) => {
        const steps = stepsBack();
        if (!steps || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        navigate(steps);
    };

    return <ButtonLink {...props} to={to} look="second" size="small" onClick={goBack} />;
}

export function Back({ to }) {
    const { t } = useLanguage();

    return (
        <BackLink to={to}>
            <svg aria-hidden="true" viewBox="0 0 16 16" className="size-4 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] rtl:-scale-x-100"><path d="M10 3L5 8L10 13" /></svg>
            {t.back}
        </BackLink>
    );
}

// Leaves a form without saving. If something is written, LeaveAsk asks first.
export function Discard({ to, className = "" }) {
    const { t } = useLanguage();

    return <BackLink to={to} className={`text-problem! ${className}`}>{t.discard}</BackLink>;
}
