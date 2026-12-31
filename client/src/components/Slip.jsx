import { Logo } from "./Logo.jsx";

const Tear = () => <div aria-hidden="true" className="my-4 border-t-2 border-dashed border-line" />;

// A receipt on paper: what it is and its day at the top, then the sum
export function Slip({ kind, day, children }) {
    return (
        <div className="paper is-flat">
            <p className="flex justify-center text-small"><Logo /></p>
            <p className="mt-2.5 flex flex-wrap justify-center gap-x-4 text-center text-second"><span>{kind}</span>{day && <span>{day}</span>}</p>
            <Tear />
            {children}
        </div>
    );
}
