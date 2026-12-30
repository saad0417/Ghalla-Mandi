import { useLanguage } from "../i18n/useLanguage.js";
import { problemWords } from "../lib/problems.js";

// Why saving did not work. Everything typed is still there.
export function Problem({ error }) {
    const { t } = useLanguage();

    return <p role="alert" className="mb-4 font-medium text-problem empty:hidden">{error && problemWords(t, error)}</p>;
}
