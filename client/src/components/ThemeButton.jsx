import { useLanguage } from "../i18n/useLanguage.js";
import { changeTheme } from "../lib/theme.js";

// index.html puts the saved theme on the page before anything is drawn, so nothing flashes.
// The sun and the moon are the only signs without a word: everyone knows them from the phone.
export function ThemeButton() {
    const { t } = useLanguage();

    const press = ({ currentTarget }) => changeTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", currentTarget);

    return (
        <button type="button" aria-label={t.theme} title={t.theme} onClick={press} className="touch shrink-0 justify-center rounded-full hover:text-blue">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]">
                <path className="dark:hidden" d="M20 14.5A8.5 8.5 0 1 1 9.5 4A7 7 0 0 0 20 14.5Z" />
                <path className="hidden dark:block" d="M12 8A4 4 0 1 1 12 16A4 4 0 1 1 12 8ZM12 2V4M12 20V22M2 12H4M20 12H22M4.9 4.9L6.3 6.3M17.7 17.7L19.1 19.1M4.9 19.1L6.3 17.7M17.7 6.3L19.1 4.9" />
            </svg>
        </button>
    );
}
