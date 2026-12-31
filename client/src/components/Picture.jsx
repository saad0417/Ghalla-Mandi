import { useEffect, useId, useState } from "react";
import { useLanguage } from "../i18n/useLanguage.js";
import { shrinkPicture } from "../lib/picture.js";
import { Star } from "./Field.jsx";

// A private picture. The shape shimmers until it has arrived.
export function Picture({ src, alt }) {
    const { t } = useLanguage();
    const [state, setState] = useState("loading");

    if (!src || state === "broken") return <p className="flex aspect-[8/5] items-center justify-center rounded-box bg-panel p-3 text-center text-small text-second">{src ? t.picture.broken : t.picture.none}</p>;

    return (
        <a href={src} target="_blank" rel="noreferrer" className={`block aspect-[8/5] rounded-box ${state === "loading" ? "skeleton" : "bg-panel"}`}>
            <img src={src} alt={alt} loading="lazy" decoding="async" onLoad={() => setState("ready")} onError={() => setState("broken")} className={`size-full rounded-box object-contain transition-opacity duration-200 ${state === "ready" ? "" : "opacity-0"}`} />
        </a>
    );
}

// value is the chosen picture, onChange gets it already made smaller
export function PictureField({ label, value, onChange, error, isNeeded, ref }) {
    const { t } = useLanguage();
    const id = useId();
    const [preview, setPreview] = useState();
    const [isBusy, setIsBusy] = useState(false);
    const [isBroken, setIsBroken] = useState(false);

    useEffect(() => {
        if (!value) return;

        const url = URL.createObjectURL(value);
        setPreview(url); // eslint-disable-line react-hooks/set-state-in-effect -- the link must be made and removed together
        return () => URL.revokeObjectURL(url);
    }, [value]);

    const choose = async ({ target }) => {
        const [file] = target.files;
        if (!file) return;

        setIsBusy(true);
        setIsBroken(false);

        try {
            onChange(await shrinkPicture(file));
        } catch {
            setIsBroken(true);
        }

        setIsBusy(false);
        target.value = "";
    };

    const problem = isBroken ? t.problem.picture : error;

    return (
        <div className="min-w-0">
            <p className="mb-1.5 font-semibold">{label}{isNeeded && <Star />}</p>
            <label className={`relative flex aspect-[8/5] cursor-pointer items-center justify-center overflow-hidden rounded-box border-[1.5px] bg-page text-center font-semibold text-blue has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-blue ${problem ? "border-problem" : "border-edge"}`}>
                <input ref={ref} type="file" accept="image/*" onChange={choose} aria-label={label} aria-required={isNeeded} aria-invalid={Boolean(problem)} aria-describedby={id} className="sr-only" />
                {isBusy ? <span className="skeleton size-full" /> : value ? (
                    <>
                        <img src={preview} alt="" className="size-full object-contain" />
                        <span className="absolute end-2 bottom-2 rounded-box bg-page px-3 py-1.5 text-small">{t.change}</span>
                    </>
                ) : <span className="p-3">{t.picture.add}</span>}
            </label>
            <p id={id} className="min-h-10 pt-1 pb-3 text-small text-problem">{problem}</p>
        </div>
    );
}
