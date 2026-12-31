import { useLayoutEffect, useState } from "react";
import { DirectionProvider } from "@base-ui/react/direction-provider";
import { fadeIn } from "../lib/motion.js";
import en from "./en.js";
import ur from "./ur.js";
import { LanguageContext } from "./useLanguage.js";

const words = { en, ur };

// 30 Dec 2026, in Pakistan time and with 0 to 9 in both languages
const dates = Object.fromEntries(Object.entries({ en: "en-GB", ur: "ur-PK-u-nu-latn" }).map(([language, locale]) =>
    [language, new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Karachi" })]));
const clocks = Object.fromEntries(Object.entries({ en: "en-US", ur: "ur-PK-u-nu-latn" }).map(([language, locale]) =>
    [language, new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "Asia/Karachi" })]));

export function LanguageProvider({ children }) {
    const [language, setLanguage] = useState(() => (localStorage.getItem("language") === "ur" ? "ur" : "en"));
    const t = words[language];
    const direction = language === "ur" ? "rtl" : "ltr";

    // Before the first paint, so the page never flips from left to right in front of the person
    useLayoutEffect(() => {
        document.documentElement.lang = language;
        document.documentElement.dir = direction;
        document.title = t.name;
        localStorage.setItem("language", language);
    }, [language, direction, t]);

    const date = (value) => dates[language].format(new Date(value)).replace("،", "").replaceAll(" ", "\u00a0");
    const time = (value) => clocks[language].format(new Date(value));
    const switchLanguage = () => {
        setLanguage(language === "ur" ? "en" : "ur");
        fadeIn(document.getElementById("root"));
    };

    return (
        <LanguageContext value={{ t, direction, date, time, switchLanguage }}>
            <DirectionProvider direction={direction}>{children}</DirectionProvider>
        </LanguageContext>
    );
}
