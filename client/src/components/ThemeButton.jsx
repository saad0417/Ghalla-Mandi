import { useLanguage } from "../i18n/useLanguage.js";
import { flipTheme } from "../lib/theme.js";
import { Icon } from "./Icon.jsx";

// index.html puts the saved theme on the page before anything is drawn, so nothing flashes
export function ThemeSign() {
    return <><Icon of="moon" className="dark:hidden" /><Icon of="sun" className="hidden dark:block" /></>;
}

// The sun and the moon are the only signs without a word: everyone knows them from the phone
export function ThemeButton() {
    const { t } = useLanguage();

    return (
        <button type="button" aria-label={t.theme} title={t.theme} onClick={({ currentTarget }) => flipTheme(currentTarget)} className="touch shrink-0 justify-center rounded-full hover:text-blue">
            <ThemeSign />
        </button>
    );
}
