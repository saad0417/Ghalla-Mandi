import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { useSave } from "../lib/data.js";
import { problemWords } from "../lib/problems.js";
import { Button, TextButton } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { Sheet } from "./Sheet.jsx";

// A button that asks once more before something that cannot simply be taken back.
// save gets the written reason when "reason" is the label of its box.
export function Ask({ button, title, text, action, done, reason, look = "problem", className, save, onDone }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [why, setWhy] = useState("");
    const saving = useSave(save, {
        onSuccess: (data) => {
            setIsOpen(false);
            if (done) toast.success(done);
            onDone?.(data);
        }
    });

    return (
        <>
            <TextButton className={`${look === "problem" ? "text-problem!" : ""} ${className ?? ""}`} onClick={() => { saving.reset(); setWhy(""); setIsOpen(true); }}>{button}</TextButton>
            <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={title}>
                {text && <p className="mb-5 text-second">{text}</p>}
                {reason && <Field label={reason} value={why} onChange={({ target }) => setWhy(target.value)} />}
                {saving.error && <p role="alert" className="mb-4 text-problem">{problemWords(t, saving.error)}</p>}
                <div className="flex gap-2.5 *:flex-1">
                    <Button look="second" onClick={() => setIsOpen(false)}>{t.no}</Button>
                    <Button look={look} busy={saving.isPending} onClick={() => saving.mutate(why.trim())}>{action}</Button>
                </div>
            </Sheet>
        </>
    );
}
