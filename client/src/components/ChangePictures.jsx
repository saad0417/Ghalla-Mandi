import { useState } from "react";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave } from "../lib/data.js";
import { Button, TextButton } from "./Button.jsx";
import { PictureField } from "./Picture.jsx";
import { Problem } from "./Problem.jsx";
import { Sheet } from "./Sheet.jsx";

// Sends new pictures. fields are the names the backend expects, with their labels.
export function ChangePictures({ button, path, fields }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(false);
    const [pictures, setPictures] = useState({});
    const [isTried, setIsTried] = useState(false);

    const saving = useSave(() => {
        const body = new FormData();
        for (const { name } of fields) body.append(name, pictures[name]);
        return request(path, { method: "PATCH", body });
    }, {
        onSuccess: () => {
            setIsOpen(false);
            toast.success(t.saved);
        }
    });

    const open = () => {
        saving.reset();
        setPictures({});
        setIsTried(false);
        setIsOpen(true);
    };

    const save = () => {
        setIsTried(true);
        if (fields.every(({ name }) => pictures[name])) saving.mutate();
    };

    return (
        <>
            <TextButton onClick={open}>{button}</TextButton>
            <Sheet isOpen={isOpen} onClose={() => setIsOpen(false)} title={button}>
                <div className={fields.length > 1 ? "grid gap-x-4 computer:grid-cols-2" : ""}>
                    {fields.map(({ name, label }) => (
                        <PictureField isNeeded key={name} label={label} value={pictures[name]} onChange={(file) => setPictures((old) => ({ ...old, [name]: file }))} error={isTried && !pictures[name] && t.need.picture} />
                    ))}
                </div>
                <Problem error={saving.error} />
                <Button busy={saving.isPending} onClick={save} className="w-full">{saving.isPending ? t.picture.sending : t.save}</Button>
            </Sheet>
        </>
    );
}
