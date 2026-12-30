import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Button, ButtonLink } from "../components/Button.jsx";
import { Choice } from "../components/Field.jsx";
import { Foot } from "../components/Foot.jsx";
import { TopBar } from "../components/Frame.jsx";
import { Logo } from "../components/Logo.jsx";
import { Photo } from "../components/Photo.jsx";
import { Sign } from "../components/Sign.jsx";
import { Sum } from "../components/Sum.jsx";
import { Tabs } from "../components/Tabs.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { amount, money, name } from "../lib/format.js";
import { isStill } from "../lib/motion.js";
import { calculateReceipt } from "../lib/receipt.js";
import { afterWords, itemWords, receiptWords } from "../lib/words.js";
import "./front.css";

// Sample receipts. The totals further down the page are counted from them.
const sample = (receipt) => ({ commissionType: "PERCENTAGE", commissionValue: 1, ...receipt });
const samples = {
    INWARD: sample({ who: "seller", movementType: "INWARD", quantity: 120, rate: 3900, charges: [{ borneBy: "CUSTOMER", amount: 1320 }] }),
    OUTWARD: sample({ who: "mill", movementType: "OUTWARD", quantity: 200, rate: 4000, charges: [{ borneBy: "CUSTOMER", amount: 2000 }] }),
    trader: sample({ who: "trader", movementType: "OUTWARD", quantity: 45, rate: 4000, charges: [] }),
    farmer: sample({ who: "farmer", movementType: "INWARD", quantity: 60, rate: 3900, charges: [] })
};

const read = (t, { who, quantity, rate, ...receipt }) => {
    const items = [{ productName: t.front.wheat, unitOfMeasurement: "MAUND", quantity, ratePerUnit: rate }];
    const totals = calculateReceipt({ ...receipt, items });

    return { ...receipt, ...totals, items, rate, who: t.front.people[who], balance: receipt.movementType === "INWARD" ? -totals.netAmount : totals.netAmount };
};

const part = "mx-auto max-w-336 px-4.5 computer:px-10";
const heading = "text-[1.625rem] leading-tight font-bold text-balance computer:text-title";

// True from the first time that a good part of the element is on the screen
const useSeen = () => {
    const box = useRef(null);
    const [isSeen, setIsSeen] = useState(false);

    useEffect(() => {
        const watcher = new IntersectionObserver(([{ isIntersecting }]) => {
            if (!isIntersecting) return;
            setIsSeen(true);
            watcher.disconnect();
        }, { threshold: 0.35 });

        watcher.observe(box.current);
        return () => watcher.disconnect();
    }, []);

    return [box, isSeen];
};

// The words of the sentence come one after the other, like someone writing
function Written({ parts }) {
    let at = 0;

    return parts.map((part, index) => {
        const isBold = Array.isArray(part);
        const words = (isBold ? part[0] : part).split(/( +)/).map((word, place) => (word.trim() ? <span key={place} className="word" style={{ "--at": at++ }}>{word}</span> : word));
        return isBold ? <strong key={index} className="font-bold">{words}</strong> : words;
    });
}

// Words that come up one after the other when they are scrolled to
function Reveal({ as: Tag = "p", text, className }) {
    const [box, isSeen] = useSeen();

    return <Tag ref={box} className={`reveal ${isSeen ? "is-seen" : ""} ${className}`}><Written parts={[text]} /></Tag>;
}

// A real receipt of the app with sample figures
function Example() {
    const { t } = useLanguage();
    const [box, isSeen] = useSeen();
    const [picked, setPicked] = useState("INWARD");
    const [type, setType] = useState("INWARD");
    const [isFirst, setIsFirst] = useState(true);

    const { who, rate, items, itemsSubtotal, commissionAmount, commissionType, commissionValue, charges, netAmount, balance } = read(t, samples[type]);
    const isBuy = type === "INWARD";
    const sign = isBuy ? "−" : "+";
    const what = itemWords(t, items[0]);
    const words = { what, name: name(who), rate: money(rate) };

    // After the first time it does not write itself again: the old words fade out, then the new ones in
    const choose = ({ target }) => {
        setPicked(target.value);
        setIsFirst(false);
    };

    useEffect(() => {
        const timer = setTimeout(() => setType(picked), isStill() ? 0 : 140);
        return () => clearTimeout(timer);
    }, [picked]);

    const turn = `turn ${picked === type ? "" : "is-leaving"}`;

    return (
        <div ref={box} className={`computer:grid computer:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] computer:items-start computer:gap-20 ${isFirst ? `writes-itself ${isSeen ? "is-seen" : ""}` : ""}`}>
            <div>
                <div className="max-w-104">
                    <Choice
                        label={t.receipt.whatHappened}
                        name="sample"
                        options={[{ value: "INWARD", text: t.receipt.weBought }, { value: "OUTWARD", text: t.receipt.weSold }]}
                        ref={(input) => { if (input) input.checked = input.value === picked; }}
                        onChange={choose}
                    />
                </div>
                <p className={`${turn} mt-7 mb-9 min-h-[3lh] text-[1.75rem] leading-[1.3] wrap-break-word computer:text-[2.75rem] computer:leading-[1.25] rtl:leading-[2]`}>
                    <Written parts={isBuy ? t.receipt.sentenceBuy(words) : t.receipt.sentenceSell(words)} />
                </p>
            </div>
            <div className="paper mx-auto w-full max-w-104 px-6 py-9 computer:px-9 computer:py-10">
                <p className="flex items-center justify-between gap-3"><Logo /><span className="text-small text-second">{t.front.sample}</span></p>
                <div className={turn}>
                    <p className="mt-6 mb-3 border-b border-line pb-3 text-title leading-snug font-bold computer:text-[1.625rem]"><bdi>{who}</bdi></p>
                    <Sum
                        rows={[
                            { label: what, value: amount(itemsSubtotal) },
                            { label: t.receipt.commissionWords({ type: commissionType, value: commissionValue }), value: `${sign} ${amount(commissionAmount)}` },
                            { label: t.charge.LABOUR, value: `${sign} ${amount(charges[0].amount)}` }
                        ]}
                        total={isBuy ? t.receipt.youPay : t.receipt.theyPay}
                        value={money(netAmount)}
                    />
                    <p className="mt-4 flex flex-col items-start gap-2">
                        <span className="mark">{t.receipt.notPaid}</span>
                        <span className="result min-h-[2lh] text-second">{afterWords(t, who, balance)}</span>
                    </p>
                </div>
                <p className="mt-10 flex gap-8 text-small text-second">
                    {[t.printSign.shop, t.printSign.customer].map((side) => <span key={side} className="flex-1 border-t border-edge pt-1">{side}</span>)}
                </p>
            </div>
        </div>
    );
}

// The account book, open at the page of the customers
function Book({ people }) {
    const { t } = useLanguage();
    const [box, isSeen] = useSeen();
    const sum = (isTheirs) => people.reduce((total, { balance }) => total + (balance > 0 === isTheirs ? Math.abs(balance) : 0), 0);
    const cell = "w-22 border-s border-line px-1.5 text-end align-top last:pe-0 computer:w-30 computer:px-3";

    return (
        <div ref={box} className={`book ${isSeen ? "is-seen" : ""}`}>
            <div className="flex flex-col justify-center px-5 pt-9 pb-11 computer:px-14 computer:py-16">
                <Reveal as="h2" text={t.front.oweTitle} className="text-[1.625rem] leading-tight font-bold text-balance computer:text-[2.75rem] computer:leading-[1.12] rtl:leading-[1.9]" />
                <Reveal text={t.front.oweText} className="mt-3 max-w-[42ch] text-pretty text-second computer:mt-5 computer:text-name" />
            </div>
            <div className="book-page px-5 pt-9 pb-7 computer:px-12 computer:py-12">
                <p className="flex items-baseline justify-between gap-3"><span className="text-name font-bold">{t.menu.customers}</span><span className="text-small text-second">{t.front.sample}</span></p>
                <table className="mt-3 w-full table-fixed">
                    <thead className="border-b-[1.5px] border-edge text-small text-second">
                        <tr>
                            <th scope="col" className="py-2 text-start font-semibold">{t.front.who}</th>
                            <th scope="col" className={`${cell} py-2 font-semibold`}>{t.front.theyOwe}</th>
                            <th scope="col" className={`${cell} py-2 font-semibold`}>{t.front.youOwe}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {people.map(({ who, note, balance }) => (
                            <tr key={who} className="border-b border-line">
                                <th scope="row" className="py-2.5 pe-2 text-start leading-snug font-semibold"><bdi className="block">{who}</bdi><span className="block text-small font-normal text-second max-computer:hidden">{note}</span></th>
                                <td className={`${cell} py-2.5 font-semibold`}>{balance > 0 && amount(balance)}</td>
                                <td className={`${cell} py-2.5 font-semibold`}>{balance < 0 && amount(-balance)}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot className="border-t-[1.5px] border-edge font-bold computer:text-name">
                        <tr>
                            <th scope="row" className="py-3 pe-2 text-start">{t.front.total}</th>
                            <td className={`${cell} py-3`}>{amount(sum(true))}</td>
                            <td className={`${cell} py-3`}>{amount(sum(false))}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        </div>
    );
}

// How the list of receipts looks on a phone. A picture made of real text, so it changes with the language.
function Phone({ people }) {
    const { t } = useLanguage();

    return (
        <div aria-hidden="true" className="mx-auto w-full max-w-88 rounded-[2.25rem] border-[1.5px] border-edge bg-page p-2.5 shadow-[0_18px_44px_rgb(27_29_36/0.12)] select-none">
            <div className="overflow-hidden rounded-[1.75rem] border border-line">
                <p className="px-4 pt-4"><Logo /></p>
                <p className="px-4 pt-4 pb-3 text-title font-bold">{t.menu.receipts}</p>
                <div className="px-4">
                    {people.slice(0, 3).map(({ who, note, value }) => (
                        <p key={who} className="flex justify-between gap-3 border-t border-line py-3">
                            <span className="min-w-0"><bdi className="block font-semibold">{who}</bdi><span className="block text-small text-second">{note}</span></span>
                            <span className="shrink-0 text-end"><span className="block font-semibold">{amount(value)}</span><span className="mark text-small">{t.receipt.notPaid}</span></span>
                        </p>
                    ))}
                </div>
                <p className="flex gap-2 border-t border-line p-3">
                    {[t.receipt.buy, t.receipt.sell].map((text) => <span key={text} className="flex min-h-13 flex-1 items-center justify-center rounded-box bg-fill px-2 py-1.5 text-center text-small leading-snug font-semibold text-white">{text}</span>)}
                </p>
                <p className="flex justify-around border-t border-line py-3 text-small">
                    {["today", "receipts", "payments", "more"].map((word) => <span key={word} className={word === "receipts" ? "font-bold text-blue" : ""}>{t.menu[word]}</span>)}
                </p>
            </div>
        </div>
    );
}

// The messages of the app, over the picture. The amounts are those of the samples below.
function Notes({ people: [seller, mill] }) {
    const { t } = useLanguage();
    const notes = [
        [t.receipt.savedDone, seller, "start-0 top-[30%] computer:start-[8%] computer:top-[40%]"],
        [t.payment.receive, mill, "end-0 top-[62%] computer:top-[56%]"]
    ];

    return (
        <div aria-hidden="true">
            {notes.map(([title, { who, value }, position], index) => (
                <p key={title} className={`note glass-dark absolute flex items-center gap-3 rounded-panel p-3 pe-5 ${position}`} style={{ "--at": index }}>
                    <Sign />
                    <span className="leading-snug">
                        <span className="block font-semibold">{title}</span>
                        <span className="block text-small text-white/85"><bdi>{who}</bdi>{t.comma}<bdi dir="ltr" className="font-bold text-white">{money(value)}</bdi></span>
                    </span>
                </p>
            ))}
            <p className="note glass-dark absolute start-0 top-[72%] flex items-center rounded-panel px-4 py-3 max-computer:hidden" style={{ "--at": 2 }}>
                <span className="mark">{t.today.cheques(1)}</span>
            </p>
        </div>
    );
}

export default function Front() {
    const { t, direction, switchLanguage } = useLanguage();
    const [reading, setReading] = useState("");

    useEffect(() => {
        document.title = t.front.tab;
    }, [t]);

    // The tab of the part that is being read
    useEffect(() => {
        const watcher = new IntersectionObserver((parts) => parts.forEach(({ isIntersecting, target: { id } }) => {
            setReading((old) => (isIntersecting ? id : old === id ? "" : old));
        }), { rootMargin: "-30% 0px -65%" });

        // From a link on another page
        if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();

        document.querySelectorAll("main section[id]").forEach((part) => watcher.observe(part));
        return () => watcher.disconnect();
    }, []);

    const sections = [["receipts", t.menu.receipts], ["customers", t.menu.customers], ["phone", t.front.phone]];
    const at = sections.findIndex(([id]) => id === reading);
    const people = Object.values(samples).map((item) => read(t, item)).map((receipt) => ({ who: receipt.who, note: receiptWords(t, receipt), value: receipt.netAmount, balance: receipt.balance }));

    return (
        <>
            <TopBar menu={(
                <Tabs label={t.mainMenu} at={at} words={sections.map(([, text]) => text)}>
                    {sections.map(([id, text]) => <a key={id} href={`#${id}`} className="tab">{text}</a>)}
                </Tabs>
            )}
            >
                <Link to="/sign-in" className="inline-flex min-h-10 items-center rounded-box bg-white px-5 font-semibold whitespace-nowrap text-[#0c5a78] transition-colors duration-150 hover:bg-[#e0eff4] max-computer:hidden">{t.front.signIn}</Link>
            </TopBar>
            <main>
                <div className="relative overflow-hidden">
                    <div className="hero-picture absolute inset-x-0 bottom-0 -z-20 h-92 computer:inset-y-0 computer:start-auto computer:h-auto computer:w-[60%] rtl:-scale-x-100">
                        <Photo fetchPriority="high" className="size-full" />
                    </div>
                    <div className={`${part} edge-wide relative grid computer:min-h-[min(54rem,100dvh-3.75rem)] computer:grid-cols-2 computer:gap-6`}>
                        <div className="self-center pt-12 pb-8 computer:py-16">
                            <h1 className="text-[2.375rem] leading-[1.12] font-bold computer:max-w-136 computer:text-[3.75rem] computer:leading-[1.06] rtl:leading-[1.85]">{t.front.title}</h1>
                            <p className="mt-5 max-w-[42ch] text-pretty text-name text-second computer:mt-8 computer:text-[1.375rem]">{t.front.text}</p>
                            <ButtonLink to="/sign-in" className="mt-8 px-9 computer:mt-36 max-computer:w-full max-computer:max-w-104">{t.front.signIn}</ButtonLink>
                        </div>
                        <div className="relative min-h-76 computer:absolute computer:inset-y-0 computer:start-1/2 computer:min-h-0 computer:w-[min(50%-4.5vw,35rem)]">
                            <Notes people={people} />
                        </div>
                    </div>
                </div>

                <section id="receipts" className={`${part} pt-16 computer:pt-24`}>
                    <Reveal as="h2" text={t.front.writeTitle} className={heading} />
                    <Reveal text={t.front.writeText} className="mt-3 mb-8 max-w-[75ch] text-pretty text-second computer:mb-10" />
                    <Example />
                </section>

                <section id="customers" className="mt-20 bg-panel py-12 computer:mt-28 computer:py-20 dark:bg-page">
                    <div className={part}><Book people={people} /></div>
                </section>

                <section id="phone" className={`${part} grid items-center gap-x-20 gap-y-10 pt-20 computer:grid-cols-2 computer:pt-28`}>
                    <div>
                        <Reveal as="h2" text={t.front.phoneTitle} className={heading} />
                        <Reveal text={t.front.phoneText} className="mt-3 mb-5 max-w-[52ch] text-pretty text-second" />
                        <Button look="second" lang={direction === "rtl" ? "en" : "ur"} onClick={switchLanguage}>{t.front.switch}</Button>
                    </div>
                    <Phone people={people} />
                </section>

                <section className={`${part} pt-20 pb-20 computer:py-28`}>
                    <Reveal as="h2" text={t.front.signTitle} className={heading} />
                    <Reveal text={t.front.signText} className="mt-3 mb-7 max-w-[60ch] text-pretty text-second" />
                    <ButtonLink to="/sign-in" className="px-9 max-computer:w-full max-computer:max-w-104">{t.front.signIn}</ButtonLink>
                </section>
            </main>
            <Foot className={part} />
        </>
    );
}
