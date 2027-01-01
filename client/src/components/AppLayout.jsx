import { useEffect, useLayoutEffect, useRef } from "react";
import { Navigate, Outlet, ScrollRestoration, useLocation, useMatches, useNavigation } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { can, canOpen } from "../lib/menu.js";
import { fadeIn } from "../lib/motion.js";
import { rememberPlace } from "../lib/places.js";
import { useUser } from "../lib/user.js";
import { LoadingRows } from "./Loading.jsx";
import { PhoneMenu, SideBar } from "./Menu.jsx";
import { Message } from "./Message.jsx";

export function AppLayout() {
    const { t } = useLanguage();
    const location = useLocation();
    const { state, location: next } = useNavigation();
    const path = (next ?? location).pathname;
    const { needs } = useMatches().at(-1).handle ?? {};
    const { data: user, isPending, isError, refetch } = useUser();
    const page = useRef(null);
    const beside = useRef(null);

    useLayoutEffect(() => fadeIn(page.current), [location.pathname]);
    useEffect(() => rememberPlace(location.pathname), [location]);

    if (isError) return <main className="mx-auto max-w-250 px-4.5 pt-10"><Message title={t.problem.noConnection} action={t.tryAgain} onAction={refetch} /></main>;

    // After signing in again the person comes back to the same page
    if (!isPending && !user) return <Navigate to="/sign-in" replace state={user === null ? { from: location } : null} />;

    const isAllowed = user && canOpen(user, location.pathname) && (!needs || can(user, needs));

    return (
        <>
            {state === "loading" && <div className="page-bar appear-late" />}
            <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-20 focus:bg-page focus:p-3 focus:text-blue">{t.skip}</a>
            <SideBar user={user} path={path} beside={beside} />
            <PhoneMenu user={user} path={path} place={location.key} />
            <div ref={beside} className="beside-menu">
                <main ref={page} id="page" tabIndex={-1} aria-busy={isPending} className="mx-auto max-w-250 px-6 pt-6 pb-32 outline-none computer:max-w-none computer:px-[max(2.5rem,14%-5rem)] computer:pt-8 computer:pb-16 print:max-w-none print:p-0">
                    {isPending ? <Loading /> : isAllowed ? <Outlet context={user} /> : <Message title={t.problem.notAllowed} text={t.problem.askOwner} />}
                </main>
            </div>
            <ScrollRestoration />
        </>
    );
}

// The shape of a page while the app finds out who is signed in
function Loading() {
    return (
        <>
            <span className="skeleton appear-late mb-8 h-9 w-3/5 max-w-80" />
            <LoadingRows />
        </>
    );
}
