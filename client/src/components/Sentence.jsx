// A sentence from the words file. The parts in their own array are bold.
export function Sentence({ parts }) {
    return parts.map((part, index) => (Array.isArray(part) ? <strong key={index} className="font-bold">{part[0]}</strong> : part));
}
