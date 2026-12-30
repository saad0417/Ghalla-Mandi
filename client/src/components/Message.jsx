import { Button } from "./Button.jsx";

// Says one thing and gives the next step
export function Message({ level: Heading = "h1", title, text, action, onAction, children }) {
    return (
        <div className={Heading === "h1" ? "" : "border-b border-line pt-6 pb-8"}>
            <Heading className={Heading === "h1" ? "text-title font-bold" : "text-name font-bold"}>{title}</Heading>
            {text && <p className="mt-1.5 max-w-[65ch]">{text}</p>}
            {action && <Button className="mt-6" onClick={onAction}>{action}</Button>}
            {children}
        </div>
    );
}
