import { useEffect } from "react";
import { useLanguage } from "../i18n/useLanguage.js";

// The name of the page in the browser tab
export function useTabName(tab) {
    const { t } = useLanguage();

    useEffect(() => {
        document.title = `${tab} - ${t.name}`;
    }, [tab, t]);
}
