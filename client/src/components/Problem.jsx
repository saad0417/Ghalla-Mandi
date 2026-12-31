import { useLanguage } from "../i18n/useLanguage.js";
import { problemWords } from "../lib/problems.js";

// Why saving did not work. Everything typed is still there. isMissing: a box is empty or wrong.
export function Problem({ error, isMissing }) {
    const { t } = useLanguage();

    return <p role="alert" className="mb-4 font-medium text-problem empty:hidden">{isMissing ? t.need.checkAbove : error && problemWords(t, error)}</p>;
}
