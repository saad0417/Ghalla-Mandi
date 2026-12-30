import { startTransition, useId, useState } from "react";
import { Combobox } from "@base-ui/react/combobox";
import { useLanguage } from "../i18n/useLanguage.js";
import { boxClass } from "../lib/box.js";
import { useCustomers } from "../lib/data.js";
import { balanceWords } from "../lib/words.js";
import { FieldFrame } from "./Field.jsx";

// Finds a customer by name, phone, CNIC or number. value and onChange use the whole customer.
export function CustomerPicker({ label, hint, value, onChange, error, ref, without }) {
    const { t } = useLanguage();
    const id = useId();
    const [text, setText] = useState("");
    const [isOpen, setIsOpen] = useState(false);
    const { data, isPending, isError } = useCustomers({ find: text.trim(), page: 1, limit: 20 }, { enabled: isOpen });

    const customers = (data?.customers ?? []).filter(({ _id, isActive }) => isActive && _id !== without);

    return (
        <FieldFrame id={id} label={label} hint={hint} error={error}>
            <Combobox.Root
                items={customers}
                value={value ?? null}
                onValueChange={onChange}
                open={isOpen}
                // The box answers the tap at once and the list follows, also on a slow phone
                onOpenChange={(next) => startTransition(() => setIsOpen(next))}
                onInputValueChange={(typed, { reason }) => setText(reason === "input-change" ? typed : "")}
                itemToStringLabel={(customer) => customer.name}
                isItemEqualToValue={(item, chosen) => item._id === chosen._id}
                filter={null}
                autoHighlight
            >
                <Combobox.Input ref={ref} id={id} placeholder={t.customers.find} aria-invalid={Boolean(error)} aria-describedby={`${id}-error`} className={`${boxClass(error)} placeholder:text-second`} />
                <Combobox.Portal>
                    <Combobox.Positioner sideOffset={6} className="z-30 outline-none">
                        <Combobox.Popup aria-busy={isPending || undefined} className="max-h-[min(var(--available-height),24rem)] w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain glass rounded-panel p-2 transition-[transform,opacity] duration-150 ease-out data-ending-style:opacity-0 data-starting-style:scale-[0.97] data-starting-style:opacity-0">
                            <Combobox.Status>
                                {isPending && [1, 2, 3].map((row) => <span key={row} className="skeleton my-2 h-11 w-full" />)}
                                {isError && <span className="block p-3 text-problem">{t.problem.noConnection}</span>}
                            </Combobox.Status>
                            <Combobox.Empty>{!isPending && !isError && <span className="block p-3 text-second">{t.customers.notFound}</span>}</Combobox.Empty>
                            <Combobox.List>
                                {(customer) => (
                                    <Combobox.Item key={customer._id} value={customer} className="flex min-h-13 cursor-pointer items-center justify-between gap-3 rounded-box px-3 py-1.5 outline-none data-highlighted:bg-blue-light">
                                        <span className="min-w-0">
                                            <span className="block font-semibold wrap-break-word"><bdi>{customer.name}</bdi></span>
                                            <bdi className="text-small text-second">{customer.phoneNumbers?.[0]}</bdi>
                                        </span>
                                        <span className="max-w-[50%] shrink-0 text-end text-small text-second">{balanceWords(t, customer.currentBalance)}</span>
                                    </Combobox.Item>
                                )}
                            </Combobox.List>
                        </Combobox.Popup>
                    </Combobox.Positioner>
                </Combobox.Portal>
            </Combobox.Root>
        </FieldFrame>
    );
}
