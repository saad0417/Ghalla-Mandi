import { useState } from "react";

// The wheat field. Its place has the colour of ripe wheat until it arrives, then it fades in.
export function Photo({ className = "", ...props }) {
    const [isHere, setIsHere] = useState(false);

    return (
        <picture className={`block bg-[#a98a55] ${isHere ? "" : "animate-pulse"} ${className}`}>
            <source media="(width >= 64rem)" srcSet="/front.webp" />
            <img src="/front-phone.webp" alt="" {...props} onLoad={() => setIsHere(true)} className={`size-full object-cover transition-opacity duration-500 ${isHere ? "" : "opacity-0"}`} />
        </picture>
    );
}
