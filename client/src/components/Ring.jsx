import { money } from "../lib/format.js";

const drawn = { in: "stroke-in", out: "stroke-out", less: "stroke-problem" };
const filled = { in: "bg-in", out: "bg-out", less: "bg-problem" };

// A circle cut in two. The answer stands in the middle in words, the two amounts beside or below it.
export function Ring({ title, answer, note, parts }) {
    const whole = parts.reduce((sum, { value }) => sum + value, 0);
    const first = whole ? parts[0].value / whole * 100 : 0;
    // A small gap between two parts, none around a whole circle
    const gap = first > 0 && first < 100 ? 1.2 : 0;
    const arcs = [{ from: 0, size: first }, { from: first, size: whole ? 100 - first : 0 }];

    return (
        <section className="min-w-0 print:break-inside-avoid">
            <h3 className="text-name font-bold">{title}</h3>
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-4">
                <div className="relative size-40 shrink-0">
                    <svg viewBox="0 0 100 100" aria-hidden="true" className="size-full -rotate-90 fill-none [stroke-width:15] print:[print-color-adjust:exact]">
                        <circle cx="50" cy="50" r="42" className="stroke-line/45" />
                        {arcs.map(({ from, size }, index) => size > 0 && (
                            <circle key={parts[index].text} cx="50" cy="50" r="42" pathLength="100" className={`arc ${drawn[parts[index].colour]}`} style={{ strokeDasharray: `${Math.max(size - gap, 0.8)} 100`, strokeDashoffset: -(from + gap / 2), "--late": `${150 + index * 550}ms` }} />
                        ))}
                    </svg>
                    <strong className="absolute inset-0 m-auto flex w-24 items-center justify-center text-center leading-tight">{answer}</strong>
                </div>
                <dl className="grid min-w-0 flex-1 basis-44 gap-y-3">
                    {parts.map(({ text, colour, value }) => (
                        <div key={text} className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-2.5">
                            <dt className="contents"><span aria-hidden="true" className={`mt-[0.3em] size-4 rounded-[4px] print:[print-color-adjust:exact] ${filled[colour]}`} />{text}</dt>
                            <dd className="col-start-2 text-name leading-snug font-bold"><bdi key={value} dir="ltr" className="arrive">{money(value)}</bdi></dd>
                        </div>
                    ))}
                </dl>
            </div>
            <p className="mt-3 text-second">{note}</p>
        </section>
    );
}
