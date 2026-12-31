import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { needChoice, needText } from "../lib/forms.js";
import { name, parseAmount, quantity, rate } from "../lib/format.js";
import { convertRate, kilos, unitsFor } from "../lib/units.js";
import { Ask } from "./Ask.jsx";
import { Button } from "./Button.jsx";
import { AmountField, Field } from "./Field.jsx";
import { Problem } from "./Problem.jsx";

// count: what the stock report says about this grain. A grain with stock can only get a unit that its stock can be counted in.
// The owner also writes how much there is and what one unit is worth.
export default function GrainForm({ grain, count, isOwner, onSaved }) {
    const { t } = useLanguage();
    const { register, control, handleSubmit, getValues, setValue, formState: { errors } } = useForm({
        defaultValues: {
            productName: grain?.productName ?? "",
            unitOfMeasurement: grain?.unitOfMeasurement ?? "MAUND",
            quantity: count?.quantityInStock > 0 ? quantity(count.quantityInStock) : "",
            price: grain?.stockPrice ? rate(grain.stockPrice) : ""
        }
    });
    const unit = useWatch({ control, name: "unitOfMeasurement" });
    const [written, setWritten] = useState({}); // what is not written again is counted over exactly by the backend
    const write = (box) => ({ onChange: () => setWritten((old) => ({ ...old, [box]: true })) });

    // 10 maund are 400 kg, and 4,000 for a maund is 100 for a kilo
    const changeUnit = ({ target: { value: to } }) => {
        if (!grain || !kilos[unit] || !kilos[to]) return;

        const [there, price] = ["quantity", "price"].map((box) => parseAmount(getValues(box)));
        if (there > 0) setValue("quantity", quantity(there * kilos[unit] / kilos[to]));
        if (price > 0) setValue("price", rate(convertRate(price, unit, to)));
    };

    const saved = (data) => {
        toast.success(t.saved);
        onSaved(data);
    };
    const update = (body) => request(`/product/update-product/${grain._id}`, { method: "PATCH", body });

    const saving = useSave(({ productName, unitOfMeasurement, ...stock }) => {
        const body = { productName: productName.trim(), unitOfMeasurement, kgPerUnit: kilos[unitOfMeasurement] };
        for (const box of ["quantity", "price"]) if (written[box]) body[box] = parseAmount(stock[box]) || 0;
        return grain ? update(body) : request("/product/create-product", { method: "POST", body });
    }, { onSuccess: saved });

    const submit = (event) => {
        event.stopPropagation(); // it can be opened from inside the receipt form
        handleSubmit((values) => saving.mutate(values))(event);
    };

    return (
        <form noValidate onSubmit={submit}>
            <Field isNeeded label={t.grain.name} autoComplete="off" error={errors.productName && t.need.write} {...register("productName", needText)} />
            <Field isNeeded as="select" label={t.grain.unit} hint={count && kilos[grain.unitOfMeasurement] ? t.grain.unitChanges : ""} {...register("unitOfMeasurement", { ...needChoice, onChange: changeUnit })}>
                {(count ? unitsFor(grain.unitOfMeasurement) : Object.keys(kilos)).map((choice) => <option key={choice} value={choice}>{t.unitWeight[choice]}</option>)}
            </Field>
            {isOwner && (
                <>
                    <AmountField decimals={3} label={t.grain.setAsk(t.unit[unit])} hint={count ? t.grain.setHint : t.optional} error={errors.quantity && t.need.amountOrZero} {...register("quantity", { ...write("quantity"), validate: (text) => !count?.quantityInStock || parseAmount(text) >= 0 })} />
                    <AmountField decimals={4} label={t.grain.priceAsk(t.oneUnit[unit])} hint={t.grain.priceHint} {...register("price", write("price"))} />
                </>
            )}
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{grain ? t.saveChanges : t.save}</Button>
            {grain && (
                <div className="mt-5 flex flex-wrap gap-3">
                    <Ask
                        button={grain.isActive ? t.turnOff : t.turnOn}
                        look={grain.isActive ? "problem" : "main"}
                        title={grain.isActive ? t.grain.turnOffAsk(name(grain.productName)) : t.grain.turnOnAsk(name(grain.productName))}
                        text={grain.isActive ? t.grain.turnOffText : ""}
                        action={grain.isActive ? t.turnOff : t.turnOn}
                        save={() => update({ isActive: !grain.isActive })}
                        onDone={saved}
                    />
                    {!count && (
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
