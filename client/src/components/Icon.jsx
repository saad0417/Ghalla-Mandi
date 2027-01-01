// Simple drawings for the menu, one for each page. In the menu the word is always beside it or comes up as a tip.
const drawings = {
    today: "M3 11.5L12 3.5L21 11.5M5.5 9.5V20.5H18.5V9.5M9.75 20.5V14H14.25V20.5",
    receipts: "M5 2.75H19V21.25L15.5 18.75L12 21.25L8.5 18.75L5 21.25ZM9 7.75H15M9 12.25H15",
    payments: "M2.25 5.5H21.75V18.5H2.25ZM12 9A3 3 0 1 1 12 15A3 3 0 1 1 12 9ZM5.9 12H6M18 12H18.1",
    customers: "M9 3.75A3.75 3.75 0 1 1 9 11.25A3.75 3.75 0 1 1 9 3.75ZM2.25 20.25C2.25 16.5 5 14.5 9 14.5S15.75 16.5 15.75 20.25M16 4A3.75 3.75 0 0 1 16 11M18.5 14.9C20.6 15.7 21.75 17.6 21.75 20.25",
    loans: "M13 2.5A3.75 3.75 0 1 1 13 10A3.75 3.75 0 1 1 13 2.5ZM2.5 13.5H6.5C8 12.8 9.5 12.8 11 13.5L13.2 14.5C14.8 15.3 14.2 17.5 12.5 17.5H9.5M14.2 16.2L18.9 13.9C20.9 13.1 22.3 15.5 20.5 16.7L14.5 20.5C13.3 21.2 12 21.3 10.7 20.9L7 19.7H2.5",
    stock: "M8.5 2.75H15.5L14 6.75H10ZM10 6.75C6 9 3.75 12.8 3.75 16.5C3.75 19.7 5.5 21.25 8.25 21.25H15.75C18.5 21.25 20.25 19.7 20.25 16.5C20.25 12.8 18 9 14 6.75M12 11V17.5M9 12L12 14.75L15 12",
    reports: "M3.25 13H7.75V20.75H3.25ZM9.75 8H14.25V20.75H9.75ZM16.25 3.25H20.75V20.75H16.25Z",
    books: "M12 6C10 4.3 6.5 3.75 2.5 3.75V18.5C6.5 18.5 10 19 12 20.75C14 19 17.5 18.5 21.5 18.5V3.75C17.5 3.75 14 4.3 12 6ZM12 6V20.75",
    language: "M12 2.75A9.25 9.25 0 1 1 12 21.25A9.25 9.25 0 1 1 12 2.75ZM2.75 12H21.25M12 2.75C7.5 7.5 7.5 16.5 12 21.25C16.5 16.5 16.5 7.5 12 2.75",
    signOut: "M13 3.5H4V20.5H13M10 12H21M16.75 7.5L21.25 12L16.75 16.5",
    moon: "M20 14.5A8.5 8.5 0 1 1 9.5 4A7 7 0 0 0 20 14.5Z",
    sun: "M12 8A4 4 0 1 1 12 16A4 4 0 1 1 12 8ZM12 2V4M12 20V22M2 12H4M20 12H22M4.9 4.9L6.3 6.3M17.7 17.7L19.1 19.1M4.9 19.1L6.3 17.7M17.7 6.3L19.1 4.9"
};

export function Icon({ of, className = "" }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" className={`size-6 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round] ${className}`}>
            <path d={drawings[of]} />
        </svg>
    );
}

// Three lines that turn into a cross (the open menu of a phone)
export function MenuSign({ shape }) {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true" data-shape={shape} className="menu-sign size-6 shrink-0 fill-none stroke-current stroke-2 [stroke-linecap:round] rtl:-scale-x-100">
            <path d="M4 6H20" />
            <path d="M4 12H20" />
            <path d="M4 18H20" />
        </svg>
    );
}

// The button of the side bar. Closed it is the ear of wheat of the logo, open it is an arrow back, and one grows out of
// the other: the top leaves fold into the head of the arrow, the stem becomes its line and the other leaves go into it.
export function LeafArrow() {
    const leaf = "M0 0C0-6.8 3.7-11 10.1-11C10.1-4.2 5.5 0 0 0Z";

    return (
        <svg viewBox="0 0 48 48" aria-hidden="true" className="leaf-arrow shrink-0 overflow-visible fill-current stroke-current stroke-0 [stroke-linecap:round]">
            <path className="leaf-stem" d="M22.6 37.6H25.4V46.6A1.4 1.4 0 0 1 22.6 46.6Z" />
            <g transform="translate(24 38)"><path className="leaf-line" strokeWidth="3.5" d="M0 0V-28" /></g>
            <g transform="translate(24 12)"><path className="leaf-tip" d="M0-12.1C4.6-7.5 4.6-3.6 0 0C-4.6-3.6-4.6-7.5 0-12.1Z" /></g>
            {[1, -1].map((side) => (
                <g key={side} transform={`translate(24 0) scale(${side} 1)`}>
                    <g transform="translate(0.9 38.6)"><path className="leaf-low" d={leaf} /></g>
                    <g transform="translate(0.9 29.3)"><path className="leaf-low" d={leaf} /></g>
                    <g transform="translate(0.9 20)">
                        <g className="leaf-head">
                            <path className="leaf-blade" d={leaf} />
                            <path strokeWidth="2.8" d="M1.42-1.55L8.66-9.43" />
                        </g>
                    </g>
                </g>
            ))}
        </svg>
    );
}
