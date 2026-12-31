import { useId, useRef } from "react";
import { boxClass } from "../lib/box.js";
import { typeAmount } from "../lib/format.js";
import { isStill } from "../lib/motion.js";

// A red star after the name of a box that must be filled. Screen readers hear it from the box itself.
export const Star = () => <span aria-hidden="true" className="ms-1 font-bold text-problem">*</span>;

// The space below the box is kept for the error, so the page does not jump
export function FieldFrame({ id, label, hint, error, isNeeded, children }) {
    return (
        <div className="min-w-0">
            <label htmlFor={id} className="mb-1.5 block font-semibold">{label}{isNeeded && <Star />}</label>
            {children}
            <p id={`${id}-error`} className={`min-h-10 pt-1 pb-3 text-small ${error ? "text-problem" : "text-second"}`}>{error || hint}</p>
        </div>
    );
}

// as="select" and as="textarea" look the same as a box to write in
export function Field({ label, hint, error, isNeeded, end, ref, as: Box = "input", className = "", ...props }) {
    const id = useId();

    return (
        <FieldFrame id={id} label={label} hint={hint} error={error} isNeeded={isNeeded}>
            <div className="relative">
                <Box {...props} ref={ref} id={id} aria-required={isNeeded} aria-invalid={Boolean(error)} aria-describedby={`${id}-error`} className={`${boxClass(error)} ${end ? "pe-24" : ""} ${className}`} />
                {end}
            </div>
        </FieldFrame>
    );
}

// Adds the commas and keeps the cursor after the same digit
const writeAmount = (box, decimals) => {
    const isDigit = (letter) => /[\d.]/.test(letter);
    const before = [...typeAmount(box.value.slice(0, box.selectionStart), decimals)].filter(isDigit).length;

    box.value = typeAmount(box.value, decimals);

    let place = 0;
    for (let seen = 0; seen < before && place < box.value.length; place++) if (isDigit(box.value[place])) seen++;
    box.setSelectionRange(place, place);
};

export function AmountField({ decimals = 2, onChange, ...props }) {
    return (
        <Field
            {...props}
            inputMode="decimal"
            autoComplete="off"
            dir="ltr"
            className="rtl:text-right"
            onChange={(event) => {
                writeAmount(event.target, decimals);
                return onChange(event);
            }}
        />
    );
}

// Two to four answers that are all visible. ref and the other props come from the form.
// The blue of the chosen answer slides over from the one before.
export function Choice({ label, options, error, isNeeded, columns = "grid-cols-2", ...props }) {
    const id = useId();
    const before = useRef(null);

    const remember = ({ currentTarget }) => {
        before.current = currentTarget.querySelector(":checked")?.parentElement.getBoundingClientRect();
    };

    const slide = ({ target }) => {
        const from = before.current;
        const to = target.parentElement.getBoundingClientRect();
        if (!from || isStill()) return;

        target.nextElementSibling.animate(
            { transform: [`translate(${from.left - to.left}px, ${from.top - to.top}px)`, "none"] },
            { duration: 280, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }
        );
    };

    return (
        <fieldset className="mb-5 min-w-0" aria-describedby={error && id}>
            <legend className="mb-1.5 font-semibold">{label}{isNeeded && <Star />}</legend>
            <div className={`isolate grid gap-3 ${columns}`} onPointerDown={remember} onKeyDown={remember} onChange={slide}>
                {options.map(({ value, text }) => (
                    <label key={value} className="relative flex min-h-13 cursor-pointer items-center justify-center rounded-box border-[1.5px] border-edge px-1.5 py-2 text-center text-name leading-snug font-medium transition-colors duration-200 has-checked:border-transparent has-checked:font-semibold has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-blue">
                        <input type="radio" value={value} className="peer sr-only" {...props} />
                        <span aria-hidden="true" className="invisible absolute -inset-[1.5px] -z-1 rounded-box bg-fill peer-checked:visible" />
                        {text}
                    </label>
                ))}
            </div>
            {error && <p id={id} className="pt-1 text-small text-problem">{error}</p>}
        </fieldset>
    );
}

export function Tick({ children, className = "items-center", ...props }) {
    return (
        <label className={`flex min-h-12 cursor-pointer gap-3 ${className}`}>
            <input type="checkbox" {...props} className="size-5.5 shrink-0 accent-blue" />
            <span className="min-w-0 flex-1">{children}</span>
        </label>
    );
}
