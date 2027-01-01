import { useSyncExternalStore } from "react";
import { isStill } from "./motion.js";

const setTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    document.querySelector("[name=theme-color]").content = theme === "dark" ? "#232528" : "#0c5a78";
    localStorage.setItem("theme", theme);
};

// The page in its new colours spreads out of the pressed button, with a wide, soft edge (the mask is in index.css).
// Everything else holds still meanwhile, so slow computers keep up.
const spread = async (theme, { left, top, width, height }) => {
    const root = document.documentElement;
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    root.style.setProperty("--spread-at", `${x}px ${y}px`);
    root.style.setProperty("--spread-edge", `${radius * 0.3}px`);
    root.classList.add("is-changing");
    const transition = document.startViewTransition(() => setTheme(theme));

    // Rejected if the tab is hidden: the theme has changed, only the movement is skipped
    await transition.ready.then(() => root.animate(
        { "--spread": ["0px", `${radius * 1.3}px`] },
        { duration: 700, easing: "cubic-bezier(0.45, 0, 0.35, 1)", fill: "forwards", pseudoElement: "::view-transition-new(root)" }
    ), () => {});
    await transition.finished;
    root.classList.remove("is-changing");
};

let isMoving = false;

export const changeTheme = async (theme, pressed) => {
    if (isMoving || isStill() || !document.startViewTransition) return setTheme(theme);

    isMoving = true;
    await spread(theme, pressed.getBoundingClientRect());
    isMoving = false;
};

export const flipTheme = (pressed) => changeTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark", pressed);

const watch = (onChange) => {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
};

// "light" or "dark", also when it is changed with the button in the menu
export const useTheme = () => useSyncExternalStore(watch, () => document.documentElement.dataset.theme);
