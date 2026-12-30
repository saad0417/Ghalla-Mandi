import { lazy, Suspense, useState } from "react";
import { useOutletContext } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { can } from "../lib/menu.js";
import { TextButton } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { LoadingBoxes } from "./Loading.jsx";
import { Sheet } from "./Sheet.jsx";

const GrainForm = lazy(() => import("./GrainForm.jsx"));

// onAdded gets the grain that was added from here
export function GrainField({ grains, value, onAdded, ...props }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [isAdding, setIsAdding] = useState(false);

    const shown = grains.filter(({ _id, isActive }) => isActive || _id === value).toSorted((a, b) => a.productName.localeCompare(b.productName));
    // Grains with the same name differ by their unit
    const nameOf = ({ productName, unitOfMeasurement }) =>
        shown.filter((grain) => grain.productName === productName).length > 1 ? t.grain.withUnit({ name: productName, unit: t.unit[unitOfMeasurement] }) : productName;

    return (
        <div className="min-w-0">
            <Field key={shown.length} as="select" label={t.receipt.whichGrain} {...props}>
                <option value="">{t.choose}</option>
                {shown.map((grain) => <option key={grain._id} value={grain._id}>{nameOf(grain)}</option>)}
            </Field>
            {can(user, "PRODUCT_MANAGE") && !shown.length && (
                <>
                    <TextButton className="-mt-5 mb-2" onClick={() => setIsAdding(true)}>{t.grain.add}</TextButton>
                    <Sheet isOpen={isAdding} onClose={() => setIsAdding(false)} title={t.grain.add}>
                        <Suspense fallback={<LoadingBoxes count={2} />}>
                            <GrainForm onSaved={(grain) => { setIsAdding(false); onAdded(grain); }} />
                        </Suspense>
                    </Sheet>
                </>
            )}
        </div>
    );
}
