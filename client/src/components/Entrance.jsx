import { FootLine } from "./Foot.jsx";
import { TopBar } from "./Frame.jsx";
import { Photo } from "./Photo.jsx";

// The pages around signing in: one glass box over the wheat field
export function Entrance({ title, lead, children }) {
    return (
        <div className="flex min-h-dvh flex-col">
            <Photo className="fixed inset-0 -z-20 dark:brightness-[0.45] dark:saturate-[0.7]" />
            <TopBar />
            <div className="flex grow items-center px-2.5 py-5 computer:py-3.5">
                <main className="glass mx-auto bg-page/70! w-full max-w-135 rounded-panel px-5 py-7 computer:px-8 computer:py-5">
                    <h1 className="text-title leading-tight font-bold computer:text-[1.75rem]">{title}</h1>
                    <p className="mt-0.5 mb-5 text-pretty text-second">{lead}</p>
                    {children}
                </main>
            </div>
            <FootLine />
        </div>
    );
}
