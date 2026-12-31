// Every box to write in looks like this
export const boxClass = (error) =>
    `block min-h-13 w-full rounded-box border-[1.5px] bg-page px-4 py-2.5 rtl:py-0.5 text-name caret-blue outline-none focus:border-blue focus:ring-3 focus:ring-blue/25 disabled:bg-panel disabled:text-second ${error ? "border-problem" : "border-edge"}`;

// A small button that opens more boxes, for things that are not always needed
export const extraClass = "rounded-box border border-edge px-3.5";
