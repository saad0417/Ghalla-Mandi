import { Link } from "react-router";
import { LanguageButton } from "./LanguageButton.jsx";
import { Logo } from "./Logo.jsx";
import { ThemeButton } from "./ThemeButton.jsx";

// The bar of the pages for people who are not signed in, from edge to edge. It stays on top and hides what scrolls behind it.
// Both sides are equally wide, so the menu stands in the middle.
export function TopBar({ menu, children }) {
    return (
        <header className="top-bar glass-bar sticky top-0 z-10 print:hidden">
            <div className="edge-wide mx-auto flex h-14 items-center gap-10 px-4.5 max-[75rem]:gap-6 computer:h-15">
                <span className="flex-1"><Link to="/" onClick={() => scrollTo(0, 0)} className="touch"><Logo /></Link></span>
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
