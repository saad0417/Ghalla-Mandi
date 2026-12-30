export const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// What has just come or changed fades in, so nothing snaps
export const fadeIn = (element, from = 0.15) => {
    if (element && !isStill()) element.animate({ opacity: [from, 1] }, { duration: 260, easing: "ease-out" });
};
