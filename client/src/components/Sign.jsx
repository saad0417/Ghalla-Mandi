// The small square in front of a message: a tick when it worked, "!" when it did not
export function Sign({ isProblem = false }) {
    return (
        <span aria-hidden="true" className={`flex size-9 shrink-0 items-center justify-center rounded-box ${isProblem ? "bg-page text-problem" : "bg-blue-light text-blue"}`}>
            <svg viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-3 [stroke-linecap:round] [stroke-linejoin:round]">
                <path d={isProblem ? "M12 5V13M12 18.5V18.6" : "M5 12.5L10 17.5L19 7.5"} />
            </svg>
        </span>
    );
}
