import { signed } from "../lib/format.js";

// One line for each month, week or day: its name, a bar as long as its profit, and the amount
export function ProfitRows({ rows }) {
    const largest = Math.max(...rows.map(({ profit }) => Math.abs(profit)), 1);

    return (
        <ul className="border-b border-line">
            {rows.map(({ name, profit, note }, index) => (
                <li key={name} className="grid grid-cols-[1fr_auto] items-center gap-x-5 border-t border-line py-3.5 computer:grid-cols-[14rem_minmax(0,1fr)_8.5rem] print:grid-cols-[12rem_minmax(0,1fr)_7rem] print:py-1 print:break-inside-avoid">
                    <span className="text-name font-semibold">{name}</span>
                    <span aria-hidden="true" className="col-span-2 row-start-2 my-1.5 block computer:col-span-1 computer:row-start-auto computer:my-0 print:col-span-1 print:row-start-auto print:my-0">
                        <span className={`grow block h-3.5 min-w-0.5 rounded-e-[4px] print:[print-color-adjust:exact] ${profit < 0 ? "bg-problem" : "bg-in"}`} style={{ width: `${Math.abs(profit) / largest * 100}%`, "--late": `${200 + index * 60}ms` }} />
                    </span>
                    <span className="col-start-2 row-start-1 text-end text-name font-semibold computer:col-start-3 print:col-start-3"><bdi dir="ltr">{signed(profit)}</bdi></span>
                    {note && <span className="col-span-2 text-second computer:col-start-2 print:col-start-2">{note}</span>}
                </li>
            ))}
        </ul>
    );
}
