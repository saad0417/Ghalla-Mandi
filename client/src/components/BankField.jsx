import { lazy, Suspense, useState } from "react";
import { useOutletContext } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { useBanks } from "../lib/data.js";
import { can } from "../lib/menu.js";
import { TextButton } from "./Button.jsx";
import { Field } from "./Field.jsx";
import { LoadingBoxes } from "./Loading.jsx";
import { Sheet } from "./Sheet.jsx";

const BankForm = lazy(() => import("./BankForm.jsx"));

const bankName = ({ bankName, branchName }) => [bankName, branchName].filter(Boolean).join(", ");

// onAdded gets the id of a bank that was added from here
export function BankField({ onAdded, value, ...props }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const { data: banks = [], isPending } = useBanks();
    const [isAdding, setIsAdding] = useState(false);

    // A bank that was turned off is still shown on an old cheque
    const shown = banks.filter(({ _id, isActive }) => isActive || _id === value);
    const canAdd = can(user, "BANK_MANAGE");

    return (
        <div className="min-w-0">
            {/* The key puts the chosen bank back in the box when the list arrives */}
            <Field key={shown.length} as="select" label={t.bank.which} hint={!isPending && !shown.length && !canAdd ? t.bank.noneAsk : ""} {...props}>
                <option value="">{isPending ? t.loading : t.choose}</option>
                {shown.map((bank) => <option key={bank._id} value={bank._id}>{bankName(bank)}</option>)}
            </Field>
            {canAdd && <TextButton className="-mt-5 mb-2" onClick={() => setIsAdding(true)}>{t.bank.add}</TextButton>}
            <Sheet isOpen={isAdding} onClose={() => setIsAdding(false)} title={t.bank.add}>
                <Suspense fallback={<LoadingBoxes count={3} />}>
                    <BankForm onSaved={({ _id }) => { setIsAdding(false); onAdded(_id); }} />
                </Suspense>
            </Sheet>
        </div>
    );
}
