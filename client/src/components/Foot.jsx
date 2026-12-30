import { Link } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { today } from "../lib/format.js";
import { LanguageButton } from "./LanguageButton.jsx";
import { Logo } from "./Logo.jsx";

const linkClass = "inline-flex min-h-10 items-center text-second underline-offset-4 transition-colors duration-150 hover:text-ink hover:underline";

const useParts = () => {
    const { t } = useLanguage();
    return [["receipts", t.menu.receipts], ["customers", t.menu.customers], ["phone", t.front.phone]];
};

function Year() {
    const { t } = useLanguage();
    return <p>© <bdi>{today().slice(0, 4)}</bdi> {t.name}</p>;
}

function Links({ title, children }) {
    return (
        <nav aria-label={title}>
            <p className="mb-1.5 font-semibold">{title}</p>
            <ul>{children}</ul>
        </nav>
    );
}

// The end of the front page. The pages of the app ask to sign in first and then open.
export function Foot({ className = "" }) {
    const { t } = useLanguage();

    return (
        <footer className="top-bar">
            <div className={`${className} pt-12 pb-6 computer:pt-16`}>
                <div className="grid grid-cols-2 gap-x-8 gap-y-10 computer:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                    <div className="max-computer:col-span-2">
                        <p><Logo /></p>
                        <p className="mt-4 max-w-[34ch] text-pretty text-second">{t.front.footer}</p>
                    </div>
                    <Links title={t.front.onPage}>
                        {useParts().map(([id, text]) => <li key={id}><a href={`/#${id}`} className={linkClass}>{text}</a></li>)}
                    </Links>
                    <Links title={t.front.inApp}>
                        {["today", "payments", "loans", "stock", "reports"].map((word) => <li key={word}><Link to={`/${word}`} className={linkClass}>{t.menu[word]}</Link></li>)}
                    </Links>
                </div>
                <div className="mt-10 flex items-center justify-between border-t border-line pt-4 text-small text-second computer:mt-12">
                    <Year />
                    <LanguageButton />
                </div>
            </div>
        </footer>
    );
}

// One line of the same, for the sign-in page
export function FootLine() {
    return (
        <footer className="top-bar">
            <div className="edge-wide mx-auto flex flex-wrap items-center justify-between gap-x-8 px-4.5 py-2 text-small text-second">
                <Year />
                <ul className="flex flex-wrap gap-x-6">
                    {useParts().map(([id, text]) => <li key={id}><a href={`/#${id}`} className={linkClass}>{text}</a></li>)}
                </ul>
            </div>
        </footer>
    );
}
