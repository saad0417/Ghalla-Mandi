import { Link, useOutletContext } from "react-router";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { visibleMenu } from "../lib/menu.js";
import { useSignOut } from "../lib/user.js";

const rowClass = "flex min-h-14 w-full items-center border-t border-line text-start text-name";

// Everything that does not fit in the phone menu
export function More() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const signOut = useSignOut(() => toast.error(t.problem.noConnection));

    return (
        <>
            <h1 className="mb-4 text-title font-bold">{t.menu.more}</h1>
            {visibleMenu(user).slice(3).map(({ path, word }) => <Link key={path} to={path} className={rowClass}>{t.menu[word]}</Link>)}
            <button type="button" disabled={signOut.isPending} className={`${rowClass} gap-3 text-blue`} onClick={() => signOut.mutate()}>
                {t.signIn.signOut}
                {signOut.isPending && <span className="spinner" aria-hidden="true" />}
            </button>
            <p className="border-t border-line pt-4 text-second"><bdi>{user.name}</bdi></p>
        </>
    );
}
