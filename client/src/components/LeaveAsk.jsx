import { useLanguage } from "../i18n/useLanguage.js";
import { Button } from "./Button.jsx";
import { Sheet } from "./Sheet.jsx";

// blocker comes from useLeave
export function LeaveAsk({ blocker }) {
    const { t } = useLanguage();
    const stay = () => blocker.reset?.();

    return (
        <Sheet isOpen={blocker.state === "blocked"} onClose={stay} title={t.leave.title}>
            <p className="mb-5 text-second">{t.leave.text}</p>
            <div className="flex gap-2.5 *:flex-1">
                <Button look="second" onClick={stay}>{t.leave.stay}</Button>
                <Button look="problem" onClick={() => blocker.proceed?.()}>{t.leave.go}</Button>
            </div>
        </Sheet>
    );
}
