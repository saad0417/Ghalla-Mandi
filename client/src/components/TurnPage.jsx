import { Link, useSearchParams } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";

// For lists where the backend does not say how many pages there are
export function TurnPage({ page, hasNext }) {
    const { t } = useLanguage();
    const [params] = useSearchParams();

    if (page === 1 && !hasNext) return null;

    const link = (number, text) => {
        const next = new URLSearchParams(params);
        next.set("page", number);
        return <Link to={`?${next}`} className="touch font-semibold text-blue hover:underline">{text}</Link>;
    };

    return (
        <nav aria-label={t.pages} className="flex justify-between pt-3 print:hidden">
            <span>{page > 1 && link(page - 1, t.previous)}</span>
            <span>{hasNext && link(page + 1, t.next)}</span>
        </nav>
    );
}
