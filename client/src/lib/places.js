// The pages that were opened, in the order of the browser's history
const places = [];
const at = () => window.history.state?.idx ?? 0;

export const rememberPlace = (path) => {
    places.length = at();
    places[at()] = path;
};

// How far back the page before this one is. After saving a form the same page can be there twice. 0 means it is not known.
export const stepsBack = () => {
    const now = at();
    const before = places.slice(0, now).findLastIndex((path) => path && path !== places[now]);
    return before < 0 ? 0 : before - now;
};
