import { Link } from "react-router";
import { LanguageButton } from "./LanguageButton.jsx";
import { Logo } from "./Logo.jsx";
import { ThemeButton } from "./ThemeButton.jsx";

// One bar for every page, from edge to edge. It stays on top and hides what scrolls behind it.
// Both sides are equally wide, so the menu stands in the middle.
// Inside the app it scrolls away on phones, where the menu is at the bottom.
export function TopBar({ home = "/", isApp, menu, children }) {
    return (
        <header className={`top-bar top-0 z-10 print:hidden ${isApp ? "computer:sticky" : "sticky"}`}>
            <div className="edge-wide mx-auto flex h-14 items-center gap-10 px-4.5 max-[75rem]:gap-6 computer:h-15">
                <span className="flex-1"><Link to={home} onClick={() => scrollTo(0, 0)} className="touch"><Logo /></Link></span>
                {menu}
                <span className="flex flex-1 items-center justify-end gap-3 computer:gap-5">
                    <ThemeButton />
                    <LanguageButton />
                    {children}
                </span>
            </div>
        </header>
    );
}
