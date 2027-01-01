export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// What has just come or changed fades in, so nothing snaps
export const fadeIn = (element, from = 0.15) => {
    if (element && !isStill()) element.animate({ opacity: [from, 1] }, { duration: 260, easing: "ease-out" });
};

const timing = { id: "menu", duration: 420, easing: "cubic-bezier(0.32, 0.72, 0, 1)" };

// Opens or closes the side bar, and the page beside it gets narrower or wider with it.
// Pressed again halfway, both go back from where they are.
export const slideMenu = (bar, beside, change) => {
    const parts = [[bar, "clipPath"], [beside, "paddingInlineStart"]];
    const now = () => parts.map(([part, style]) => getComputedStyle(part)[style]);
    const from = now();

    for (const [part] of parts) part.getAnimations().filter(({ id }) => id === "menu").forEach((old) => old.cancel());
    change();
    if (isStill()) return;

    const to = now();
    parts.forEach(([part, style], index) => part.animate({ [style]: [from[index], to[index]] }, timing));
};
