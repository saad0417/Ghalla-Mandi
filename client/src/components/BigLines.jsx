// A few short sentences that end in an amount, in larger letters. An amount that is still loading keeps its place.
export function BigLines({ rows }) {
    return (
        <dl className="text-name computer:grid computer:w-fit computer:grid-cols-[auto_auto] computer:gap-x-7 computer:text-[1.5rem]">
            {rows.map(([label, value]) => (
                <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 py-0.5 computer:contents">
                    <dt className="leading-snug">{label}</dt>
                    <dd className="ms-auto leading-snug font-bold computer:text-end">{value ? <bdi key={value} dir="ltr" className="arrive">{value}</bdi> : <span aria-hidden="true" className="flex h-[1lh] items-center"><span className="skeleton h-[0.7em] w-[6em]" /></span>}</dd>
                </div>
            ))}
        </dl>
    );
}
