import { lazy, Suspense, useId, useState } from "react";
import { useOutletContext } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { boxClass } from "../lib/box.js";
import { can } from "../lib/menu.js";
import { Field, FieldFrame } from "./Field.jsx";
import { LoadingBoxes } from "./Loading.jsx";
import { Sheet } from "./Sheet.jsx";

const GrainForm = lazy(() => import("./GrainForm.jsx"));

// onAdded gets the grain that was added from here
export function GrainField({ grains, value, error, onAdded, onChange, ref, ...props }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const id = useId();
    const [isAdding, setIsAdding] = useState(false);

    const canAdd = can(user, "PRODUCT_MANAGE");
    const shown = grains.filter(({ _id, isActive }) => isActive || _id === value).toSorted((a, b) => a.productName.localeCompare(b.productName));
    // Grains with the same name differ by their unit
    const nameOf = ({ productName, unitOfMeasurement }) =>
        shown.filter((grain) => grain.productName === productName).length > 1 ? t.grain.withUnit({ name: productName, unit: t.unit[unitOfMeasurement] }) : productName;

    // The last line of the list is not a grain. It opens the box to add one.
    const choose = (event) => {
        if (event.target.value !== "add") return onChange(event);
        event.target.value = value ?? "";
        setIsAdding(true);
    };

    return (
        <div className="min-w-0">
            {canAdd && !shown.length ? (
                <FieldFrame id={id} label={t.receipt.whichGrain} hint={t.grain.none} error={error} isNeeded>
                    <button type="button" id={id} ref={ref} aria-describedby={`${id}-error`} onClick={() => setIsAdding(true)} className={`${boxClass(error)} text-start font-semibold text-blue`}>{t.grain.addPlus}</button>
                </FieldFrame>
            ) : (
                <Field key={shown.length} as="select" label={t.receipt.whichGrain} hint={shown.length ? "" : t.grain.noneAsk} error={error} onChange={choose} ref={ref} {...props}>
                    <option value="">{t.choose}</option>
                    {shown.map((grain) => <option key={grain._id} value={grain._id}>{nameOf(grain)}</option>)}
                    {canAdd && <option value="add">{t.grain.addPlus}</option>}
                </Field>
            )}
            <Sheet isOpen={isAdding} onClose={() => setIsAdding(false)} title={t.grain.add}>
                <Suspense fallback={<LoadingBoxes count={2} />}>
                    <GrainForm isOwner={user.role === "SUPER_ADMIN"} onSaved={(grain) => { setIsAdding(false); onAdded(grain); }} />
                </Suspense>
            </Sheet>
        </div>
    );
}
