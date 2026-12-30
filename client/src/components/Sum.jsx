// How an amount is made up, with the result at the end in large numbers
export function Sum({ rows, total, value }) {
    return (
        <dl>
            {rows.filter(({ isHidden }) => !isHidden).map(({ label, note, value: part, end }, index) => (
                <div key={index} className="flex items-baseline justify-between gap-5 py-1.5">
                    <dt className="min-w-0 wrap-break-word">{label}{note && <span className="block text-second">{note}</span>}{end}</dt>
                    <dd className="shrink-0" dir="ltr">{part}</dd>
                </div>
            ))}
            <div className={`flex flex-wrap items-baseline justify-between gap-x-5 pt-3 ${rows.length ? "mt-2 border-t border-ink" : ""}`}>
                <dt className="font-semibold">{total}</dt>
                <dd className="text-[1.625rem] leading-tight font-bold computer:text-[2rem]">{value}</dd>
            </div>
        </dl>
    );
}
