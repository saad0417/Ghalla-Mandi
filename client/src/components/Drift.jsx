// Grains and leaves that drift down slowly in the two empty strips beside the page.
// They never pass behind or next to words, so a screen without empty strips has none, and neither has the app itself.
const shapes = {
    grain: "M12 1C18.5 7 18.5 17 12 23C5.5 17 5.5 7 12 1ZM12 6L12 18",
    leaf: "M3 21C2 10 9 3 22 2C22 14 15 22 3 21ZM3 21L14 10"
};

// "rest" is where one lies if the person wants no movement
const strips = [
    ["drift-start start-0", [
        { shape: "grain", left: 6, size: 20, time: 38, late: 3, rest: 18 },
        { shape: "leaf", left: 64, size: 28, time: 46, late: 25, rest: 62 },
        { shape: "grain", left: 34, size: 15, time: 33, late: 29, rest: 84 },
        { shape: "grain", left: 94, size: 17, time: 41, late: 14, rest: 40 }
    ]],
    ["end-0", [
        { shape: "leaf", left: 14, size: 24, time: 44, late: 38, rest: 30 },
        { shape: "grain", left: 92, size: 20, time: 35, late: 7, rest: 56 },
        { shape: "grain", left: 40, size: 15, time: 40, late: 24, rest: 10 },
        { shape: "leaf", left: 68, size: 27, time: 48, late: 26, rest: 80 }
    ]]
];

export function Drift({ className = "" }) {
    return strips.map(([side, pieces]) => (
        <div key={side} aria-hidden="true" className={`pointer-events-none inset-y-0 hidden w-[calc((100vw-80rem)/2)] overflow-hidden min-[84rem]:[:root:not([data-menu])_&]:block print:hidden ${side} ${className}`}>
            {pieces.map(({ shape, left, size, time, late, rest }) => (
                <svg
                    key={left}
                    viewBox="0 0 24 24"
                    className="drift absolute top-0 fill-current stroke-white/40"
                    style={{ left: `calc((100% - 2.5rem) * ${left / 100})`, width: size, "--time": `${time}s`, "--late": `-${late}s`, "--rest": `${rest}vh` }}
                >
                    <path d={shapes[shape]} />
                </svg>
            ))}
        </div>
    ));
}
