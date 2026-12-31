import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { parseAmount, quantity } from "../lib/format.js";
import { Button } from "./Button.jsx";
import { AmountField } from "./Field.jsx";
import { Problem } from "./Problem.jsx";

// The owner counts the grain and writes how much there really is
export default function StockForm({ grain, inStock, onSaved }) {
    const { t } = useLanguage();
    const { register, handleSubmit, formState: { errors } } = useForm({ defaultValues: { quantity: inStock > 0 ? quantity(inStock) : "" } });

    const saving = useSave((values) => request(`/product/set-stock/${grain._id}`, { method: "PATCH", body: { quantity: parseAmount(values.quantity) } }), {
        onSuccess: () => {
            toast.success(t.saved);
            onSaved();
        }
    });

    return (
        <form noValidate onSubmit={handleSubmit((values) => saving.mutate(values))} className="mb-8">
            <AmountField
                decimals={3}
                label={t.grain.setAsk(t.unit[grain.unitOfMeasurement])}
                hint={t.grain.setHint}
                error={errors.quantity && t.need.amountOrZero}
                {...register("quantity", { validate: (text) => parseAmount(text) >= 0 })}
            />
            <Problem error={saving.error} />
            <Button type="submit" busy={saving.isPending} className="w-full">{t.grain.setSave}</Button>
        </form>
    );
}
