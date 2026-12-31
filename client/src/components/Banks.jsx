import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useBanks } from "../lib/data.js";
import { name } from "../lib/format.js";
import { Ask } from "./Ask.jsx";
import BankForm from "./BankForm.jsx";
import { Button } from "./Button.jsx";
import { Loaded, LoadingRows } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Line, Lines, Part } from "./Part.jsx";
import { Sheet } from "./Sheet.jsx";

export function Banks() {
    const { t } = useLanguage();
    const banks = useBanks();
    const [open, setOpen] = useState(null); // a bank, or "new"
    const bank = open === "new" ? undefined : open;

    const saved = () => {
        toast.success(t.saved);
        setOpen(null);
    };

    return (
        <Part title={t.settings.banks} text={t.settings.banksText} action={<Button look="second" onClick={() => setOpen("new")}>{t.bank.add}</Button>}>
            <Loaded from={banks} loading={<LoadingRows count={3} />}>
                {(list) => (list.length ? (
                    <Lines>
                        {list.toSorted((a, b) => a.bankName.localeCompare(b.bankName)).map((item) => (
                            <Line
                                key={item._id}
                                onClick={() => setOpen(item)}
                                title={item.bankName}
                                note={<>{item.branchName && <span className="block"><bdi>{item.branchName}</bdi></span>}<span className="text-second">{t.bank.code} {item.branchCode}</span></>}
                                isOff={!item.isActive}
                            />
                        ))}
                    </Lines>
                ) : <Message level="h3" title={t.bank.none} text={t.bank.noneHint} />)}
            </Loaded>
            <Sheet isOpen={Boolean(open)} onClose={() => setOpen(null)} title={bank ? t.bank.edit : t.bank.add}>
                {open && <BankForm bank={bank} onSaved={saved} />}
                {bank && (
                    <div className="mt-4 flex flex-wrap gap-3">
                        <Ask
                            button={bank.isActive ? t.turnOff : t.turnOn}
                            look={bank.isActive ? "problem" : "main"}
                            title={bank.isActive ? t.bank.turnOffAsk(name(bank.bankName)) : t.bank.turnOnAsk(name(bank.bankName))}
                            text={bank.isActive ? t.settings.bankOffText : ""}
                            action={bank.isActive ? t.turnOff : t.turnOn}
                            save={() => request(`/bank/update-bank/${bank._id}`, { method: "PATCH", body: { isActive: !bank.isActive } })}
                            onDone={saved}
                        />
                        <Ask
                            button={t.remove}
                            title={t.bank.removeAsk(name(bank.bankName))}
                            text={t.settings.bankRemoveText}
                            action={t.remove}
                            save={() => request(`/bank/delete-bank/${bank._id}`, { method: "DELETE" })}
                            onDone={saved}
                        />
                    </div>
                )}
            </Sheet>
        </Part>
    );
}
