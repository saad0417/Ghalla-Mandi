import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from "react";
import { Navigate, NavLink, Outlet, ScrollRestoration, useLocation, useMatches, useNavigation } from "react-router";
import { toast } from "sonner";
import { useLanguage } from "../i18n/useLanguage.js";
import { can, canOpen, visibleMenu } from "../lib/menu.js";
import { fadeIn } from "../lib/motion.js";
import { rememberPlace } from "../lib/places.js";
import { useSignOut, useUser } from "../lib/user.js";
import { TopBar } from "./Frame.jsx";
import { LoadingRows } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Tabs } from "./Tabs.jsx";

// Only computers need it, so phones show the page without waiting for it
const DropDown = lazy(() => import("./DropDown.jsx"));

const isIn = (path) => (item) => path === item.path || path.startsWith(`${item.path}/`);

// The place in the menu of the page that is open, or on its way. A page that is not in the row is under "More".
const placeOf = (row, path) => {
    const at = row.findIndex(isIn(path));
    return at < 0 ? row.length : at;
};

function ComputerMenu({ row, path }) {
    const { t } = useLanguage();

    return (
        <Tabs label={t.mainMenu} at={row.findIndex(isIn(path))} words={row.map(({ word }) => t.menu[word])}>
            {row.map((item) => <NavLink key={item.path} to={item.path} className="tab">{t.menu[item.word]}</NavLink>)}
        </Tabs>
    );
}

// The pages that are not in the row, and signing out
function PersonMenu({ user, items, path }) {
    const { t } = useLanguage();
    const signOut = useSignOut(() => toast.error(t.problem.noConnection));
    const look = `touch max-w-60 gap-2 rounded-box px-3 font-bold transition-colors duration-150 hover:bg-white/14 data-popup-open:bg-white/14 ${items.some(isIn(path)) ? "bg-white/14" : ""}`;
    const name = (
        <>
            {signOut.isPending && <span className="spinner" aria-hidden="true" />}
            <bdi className="truncate">{user.name}</bdi>
            <svg aria-hidden="true" viewBox="0 0 12 8" className="w-2.5 shrink-0 fill-none stroke-current stroke-2"><path d="m1 1.5 5 5 5-5" /></svg>
        </>
    );

    return (
        <span className="hidden border-s border-line ps-2 computer:block">
            <Suspense fallback={<span className={look}>{name}</span>}>
                <DropDown
                    className={look}
                    label={name}
                    items={[...items.map((item) => ({ path: item.path, text: t.menu[item.word] })), { text: t.signIn.signOut, onClick: () => signOut.mutate() }]}
                />
            </Suspense>
        </span>
    );
}

function PhoneMenu({ items, path }) {
    const { t } = useLanguage();
    const row = items.slice(0, 3);
    const words = [...row, { path: "/more", word: "more" }];

    return (
        <nav aria-label={t.mainMenu} className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-page px-2 pb-[env(safe-area-inset-bottom)] computer:hidden print:hidden">
            <div className="relative grid auto-cols-fr grid-flow-col">
                <span aria-hidden="true" className="menu-line" style={{ "--at": placeOf(row, path), width: `${100 / words.length}%` }} />
                {words.map((item) => (
                    <NavLink key={item.path} to={item.path} className="flex min-h-14 items-center justify-center font-medium text-second transition-colors duration-150 aria-[current=page]:font-semibold aria-[current=page]:text-blue">
                        {t.menu[item.word]}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}

export function AppLayout() {
    const { t } = useLanguage();
    const location = useLocation();
    const { state, location: next } = useNavigation();
    const path = (next ?? location).pathname;
    const { needs, isForm, isWide } = useMatches().at(-1).handle ?? {};
    const { data: user, isPending, isError, refetch } = useUser();
    const page = useRef(null);

    useLayoutEffect(() => fadeIn(page.current), [location.pathname]);
    useEffect(() => rememberPlace(location.pathname), [location]);

    if (isPending) return <Loading />;
    if (isError) return <main className="mx-auto max-w-250 px-4.5 pt-10"><Message title={t.problem.noConnection} action={t.tryAgain} onAction={refetch} /></main>;

    // After signing in again the person comes back to the same page
    if (!user) return <Navigate to="/sign-in" replace state={user === null ? { from: location } : null} />;

    const items = visibleMenu(user);
    // A computer has room for seven, the others are in the menu of the person
    const isOwn = ({ path: place }, index) => index > 6 || place === "/settings";
    const isAllowed = canOpen(user, location.pathname) && (!needs || can(user, needs));

    return (
        <>
            {state === "loading" && <div className="page-bar appear-late" />}
            <a href="#page" className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-20 focus:bg-page focus:p-3 focus:text-blue">{t.skip}</a>
            <TopBar home="/today" isApp menu={<ComputerMenu row={items.filter((item, index) => !isOwn(item, index))} path={path} />}><PersonMenu user={user} items={items.filter(isOwn)} path={path} /></TopBar>
            <main ref={page} id="page" tabIndex={-1} className={`mx-auto max-w-250 px-4.5 pt-3 pb-40 outline-none computer:pt-8 computer:pb-16 print:max-w-none print:p-0 ${isWide ? "computer:max-w-312" : ""}`}>
                {isAllowed ? <Outlet context={user} /> : <Message title={t.problem.notAllowed} text={t.problem.askOwner} />}
            </main>
            {!isForm && <PhoneMenu items={items} path={path} />}
            <ScrollRestoration />
        </>
    );
}

// The shape of the app while it finds out who is signed in
function Loading() {
    return (
        <>
            <TopBar home="/today" isApp menu={<span className="skeleton appear-late hidden h-4 w-100 computer:block" />} />
            <main className="mx-auto max-w-250 px-4.5 pt-3 computer:pt-8" aria-busy="true">
                <span className="skeleton appear-late mb-8 h-9 w-3/5 max-w-80" />
                <LoadingRows />
            </main>
        </>
    );
}
