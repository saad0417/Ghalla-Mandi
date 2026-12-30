import { Message } from "../components/Message.jsx";
import { useLanguage } from "../i18n/useLanguage.js";

// Shown when a page crashes or its code could not be loaded
export function Broken() {
    const { t } = useLanguage();

    return (
        <main className="mx-auto max-w-250 px-4.5 pt-10">
            <Message title={t.problem.server} action={t.tryAgain} onAction={() => location.reload()} />
        </main>
    );
}
