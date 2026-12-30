import { useLanguage } from "../i18n/useLanguage.js";
import { boxClass } from "../lib/box.js";
import { TextButton } from "./Button.jsx";

// From one day to another. Empty means everything.
export function Period({ value: { from, to }, onChange, max }) {
    const { t } = useLanguage();

    const box = (label, name, limits) => (
        <label className="block min-w-0 flex-1 computer:w-46 computer:flex-none">
            <span className="mb-1.5 block font-semibold">{label}</span>
            <input type="date" value={{ from, to }[name]} {...limits} onChange={({ target }) => onChange({ from, to, [name]: target.value })} className={`${boxClass()} px-2.5! text-body!`} />
        </label>
    );

    return (
        <div className="mb-4 flex w-full flex-wrap items-end gap-3 computer:w-auto">
            {box(t.from, "from", { max: to || max })}
            {box(t.to, "to", { min: from, max })}
            {(from || to) && <TextButton onClick={() => onChange({ from: "", to: "" })}>{t.allDays}</TextButton>}
        </div>
    );
}
