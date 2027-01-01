import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { useLanguage } from "../i18n/useLanguage.js";
import { slideMenu } from "../lib/motion.js";
import { MenuSign } from "./Icon.jsx";
import { Home, MenuRows } from "./MenuRows.jsx";

// Without its file the page still works, and only the button of the menu leads to "Try again"
const NoDrawer = ({ isOpen }) => {
    if (isOpen) throw new Error("The menu could not be loaded");
    return null;
};

// Fetched right after the page, so the page does not wait for it
const Drawer = lazy(() => import("./Drawer.jsx").catch(() => ({ default: NoDrawer })));

// On a computer: open with words, or closed with only the signs. It stays as the person left it.
export function SideBar({ user, path, beside }) {
    const { t } = useLanguage();
    const [isOpen, setIsOpen] = useState(() => localStorage.getItem("menu") !== "closed");
    const [tip, setTip] = useState(null);
    const bar = useRef(null);

    // The styles of the whole page read it, for the space beside the bar
    useLayoutEffect(() => {
        document.documentElement.dataset.menu = isOpen ? "open" : "closed";
        localStorage.setItem("menu", isOpen ? "open" : "closed");
        return () => { delete document.documentElement.dataset.menu; };
    }, [isOpen]);

    const toggle = () => slideMenu(bar.current, beside.current, () => flushSync(() => {
        setIsOpen(!isOpen);
        setTip(null);
    }));

    // The closed bar says the word of the sign that is pointed at or reached with the keyboard
    const showTip = ({ target }) => {
        const row = target.closest("a, button");
        const { top, height } = row?.getBoundingClientRect() ?? {};
        setTip(row && !isOpen ? { text: row.getAttribute("aria-label") ?? row.querySelector(".menu-word").innerText, at: top + height / 2 } : null);
    };

    useEffect(() => {
        if (!tip) return;

        const hide = ({ key }) => { if (key === "Escape") setTip(null); };
        window.addEventListener("keydown", hide);
        return () => window.removeEventListener("keydown", hide);
    }, [tip]);

    return (
        <header className="hidden computer:block print:hidden" onPointerOver={showTip} onPointerLeave={() => setTip(null)} onFocus={showTip} onBlur={() => setTip(null)}>
            <div ref={bar} className="top-bar side-bar">
                <div className="menu-top">
                    <button type="button" aria-expanded={isOpen} aria-label={isOpen ? t.closeMenu : t.openMenu} onClick={toggle} className="menu-button"><MenuSign shape={isOpen && "arrow"} /></button>
                    <Home />
                </div>
                {user && <MenuRows user={user} path={path} />}
            </div>
            {tip && <span aria-hidden="true" className="menu-tip glass-dark" style={{ top: tip.at }}>{tip.text}</span>}
        </header>
    );
}

// On a phone: a bar that stays at the top, and a button that opens the menu.
// "place" changes with every page, also with the Back button, and then the menu is closed.
export function PhoneMenu({ user, path, place }) {
    const { t } = useLanguage();
    const [openAt, setOpenAt] = useState(null);
    const isOpen = openAt === place;
    const close = () => setOpenAt(null);

    // A tablet that is turned gets the side bar
    useEffect(() => {
        const wide = matchMedia("(width >= 64rem)");
        wide.addEventListener("change", close);
        return () => wide.removeEventListener("change", close);
    }, []);

    return (
        <>
            <header className="top-bar glass-bar menu-top sticky top-0 z-10 computer:hidden print:hidden">
                <button type="button" disabled={!user} aria-haspopup="dialog" aria-expanded={isOpen} aria-label={t.openMenu} onClick={() => setOpenAt(place)} className="menu-button"><MenuSign /></button>
                <Home />
            </header>
            {user && <Suspense><Drawer user={user} path={path} isOpen={isOpen} onClose={close} /></Suspense>}
        </>
    );
}
