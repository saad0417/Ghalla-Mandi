import { useLanguage } from "../i18n/useLanguage.js";
import { money } from "../lib/format.js";
import { receiptWords } from "../lib/words.js";
import { Tick } from "./Field.jsx";

// Receipts or loans that still need money. parts says how much each one gets.
export function PickOpen({ label, items, picked, onPick, parts, error }) {
    const { t, date } = useLanguage();

    return (
        <fieldset className="mb-6 min-w-0">
            <legend className="mb-1.5 font-semibold">{label}</legend>
            <ul className="border-b border-line">
                {items.map((item) => {
                    const part = parts.find(({ id }) => id === item._id);
                    const isPicked = picked.includes(item._id);

                    return (
                        <li key={item._id} className="border-t border-line py-2">
                            <Tick checked={isPicked} onChange={() => onPick(isPicked ? picked.filter((id) => id !== item._id) : [...picked, item._id])}>
                                <span className="flex justify-between gap-4">
                                    <span className="min-w-0">
                                        <span className="block font-semibold">{item.receiptNumber ?? item.loanNumber}</span>
                                        <span className="block wrap-break-word text-second">{date(item.date ?? item.loanDate)}{item.items && `${t.comma}${receiptWords(t, item)}`}</span>
                                    </span>
                                    <span className="shrink-0 text-end">
                                        <span className="block text-second">{t.payment.remaining(money(item.amountRemaining ?? item.remainingAmount))}</span>
                                        {part && <span className="block font-semibold">{t.payment.gets(money(part.amount))}</span>}
                                    </span>
                                </span>
                            </Tick>
                        </li>
                    );
                })}
            </ul>
            <p role="alert" className="pt-1 text-small text-problem empty:hidden">{error}</p>
        </fieldset>
    );
}
