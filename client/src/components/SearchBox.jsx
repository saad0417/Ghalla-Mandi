import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { boxClass } from "../lib/box.js";

// Searches shortly after the typing stops and keeps the words in the address
export function SearchBox({ label, name = "find", ...props }) {
    const [params, setParams] = useSearchParams();
    const [text, setText] = useState(params.get(name) ?? "");
    const timer = useRef();

    useEffect(() => () => clearTimeout(timer.current), []);

    const change = ({ target: { value } }) => {
        setText(value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setParams((old) => {
            old.delete("page");
            if (value.trim()) old.set(name, value.trim());
            else old.delete(name);
            return old;
        }, { replace: true, preventScrollReset: true }), 300);
    };

    return <input {...props} type="search" aria-label={label} placeholder={label} value={text} onChange={change} className={`${boxClass()} placeholder:text-second`} />;
}
