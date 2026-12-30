import { Link } from "react-router";

const looks = {
    main: "bg-fill text-white hover:bg-fill-dark",
    second: "bg-blue-light text-blue hover:bg-line/60 dark:bg-[#30343a] dark:text-ink dark:hover:bg-[#3b4047]",
    problem: "bg-problem text-on-blue"
};

const buttonClass = "inline-flex min-h-13 items-center justify-center gap-2.5 rounded-box px-6 py-3 text-center text-name font-semibold transition-[transform,background-color] duration-120 ease-out active:scale-[0.97]";

// While busy it stays focusable and keeps its place, but does nothing
export function Button({ look = "main", busy = false, onClick, className = "", children, ...props }) {
    return (
        <button
            type="button"
            {...props}
            aria-disabled={busy || undefined}
            onClick={busy ? (event) => event.preventDefault() : onClick}
            className={`${buttonClass} aria-disabled:cursor-progress aria-disabled:opacity-80 aria-disabled:active:scale-100 ${looks[look]} ${className}`}
        >
            {busy && <span className="spinner" aria-hidden="true" />}
            {children}
        </button>
    );
}

export function ButtonLink({ look = "main", className = "", ...props }) {
    return <Link {...props} className={`${buttonClass} ${looks[look]} ${className}`} />;
}

// Words that do something, for the less important actions
export function TextButton({ className = "", ...props }) {
    return <button type="button" {...props} className={`touch font-semibold text-blue hover:underline ${className}`} />;
}

// Without an address it is only text, for people who may not open that page
export function TextLink({ to, children }) {
    return to ? <Link to={to} className="font-semibold text-blue hover:underline">{children}</Link> : <span className="font-semibold">{children}</span>;
}
