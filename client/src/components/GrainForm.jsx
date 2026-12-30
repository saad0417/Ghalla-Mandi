import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { needChoice, needText } from "../lib/forms.js";
import { name } from "../lib/format.js";
import { kilos } from "../lib/units.js";
import { Ask } from "./Ask.jsx";
import { Button } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { Problem } from "./Problem.jsx";

// isUsed: the unit of a grain that is already on receipts stays, or its stock would be counted in two units
export default function GrainForm({ grain, isUsed, onSaved }) {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { productName: grain?.productName ?? "", unitOfMeasurement: grain?.unitOfMeasurement ?? "MAUND" } });

    const saved = (data) => {
        toast.success(t.saved);
        onSaved(data);
    };
    const update = (body) => request(`/product/update-product/${grain._id}`, { method: "PATCH", body });

    const saving = useSave(({ productName, unitOfMeasurement }) => {
        const body = { productName: productName.trim(), unitOfMeasurement, kgPerUnit: kilos[unitOfMeasurement] };
        return grain ? update(body) : request("/product/create-product", { method: "POST", body });
    }, { onSuccess: saved });

    const submit = (event) => {
        event.stopPropagation(); // it can be opened from inside the receipt form
        handleSubmit((values) => saving.mutate(values))(event);
    };

    return (
        <form noValidate onSubmit={submit}>
            <Field label={t.grain.name} autoComplete="off" error={errors.productName && t.need.write} {...register("productName", needText)} />
            <Field as="select" label={t.grain.unit} hint={isUsed ? t.grain.unitStays : ""} disabled={isUsed} {...register("unitOfMeasurement", { ...needChoice, disabled: false })}>
                {Object.keys(kilos).map((unit) => <option key={unit} value={unit}>{t.unit[unit]}</option>)}
            </Field>
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{grain ? t.saveChanges : t.save}</Button>
            {grain && (
                <div className="mt-4 flex justify-between gap-4">
                    <Ask
                        button={grain.isActive ? t.turnOff : t.turnOn}
                        look="main"
                        title={grain.isActive ? t.grain.turnOffAsk(name(grain.productName)) : t.grain.turnOnAsk(name(grain.productName))}
                        text={grain.isActive ? t.grain.turnOffText : ""}
                        action={grain.isActive ? t.turnOff : t.turnOn}
                        save={() => update({ isActive: !grain.isActive })}
                        onDone={saved}
                    />
                    {!isUsed && (
                        <Ask
                            button={t.remove}
                            title={t.grain.removeAsk(name(grain.productName))}
                            text={t.grain.removeText}
                            action={t.remove}
                            save={() => request(`/product/delete-product/${grain._id}`, { method: "DELETE" })}
                            onDone={saved}
                        />
                    )}
                </div>
            )}
        </form>
    );
}
