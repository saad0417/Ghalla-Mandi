import { useLanguage } from "../i18n/useLanguage.js";

// An ear of wheat and the name
export function Logo() {
    const { t } = useLanguage();

    return (
        <span className="inline-flex items-center gap-[0.4em] text-[1.35em] leading-none font-bold whitespace-nowrap text-blue">
            <svg viewBox="12.7 -0.4 22.6 48.7" aria-hidden="true" className="h-[1.6em] shrink-0 fill-current">
                <path d="M24.9 38.6C24.9 31.8 28.6 27.6 35 27.6C35 34.4 30.4 38.6 24.9 38.6ZM23.1 38.6C23.1 31.8 19.4 27.6 13 27.6C13 34.4 17.6 38.6 23.1 38.6ZM24.9 29.3C24.9 22.5 28.6 18.3 35 18.3C35 25.1 30.4 29.3 24.9 29.3ZM23.1 29.3C23.1 22.5 19.4 18.3 13 18.3C13 25.1 17.6 29.3 23.1 29.3ZM24.9 20C24.9 13.2 28.6 9 35 9C35 15.8 30.4 20 24.9 20ZM23.1 20C23.1 13.2 19.4 9 13 9C13 15.8 17.6 20 23.1 20ZM24 -0.1C28.6 4.5 28.6 8.4 24 12C19.4 8.4 19.4 4.5 24 -0.1ZM22.6 37.6H25.4V46.6A1.4 1.4 0 0 1 22.6 46.6Z" />
            </svg>
            {t.name}
        </span>
    );
}
