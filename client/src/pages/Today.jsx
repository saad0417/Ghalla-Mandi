import { lazy, Suspense } from "react";
import { Link, useNavigate, useOutletContext } from "react-router";
import { ButtonLink } from "../components/Button.jsx";
import { ReceiptRow } from "../components/Lists.jsx";
import { Loaded, LoadingRows } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Section, Title } from "../components/Page.jsx";
import { Photo } from "../components/Photo.jsx";
import { Rows } from "../components/Rows.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { boxClass } from "../lib/box.js";
import { useData, useGrains } from "../lib/data.js";
import { amount, money, today } from "../lib/format.js";
import { can, visibleMenu } from "../lib/menu.js";
import { problemWords } from "../lib/problems.js";
import { useTabName } from "../lib/tabName.js";

// The list to search in is a large file, so the page is shown without waiting for it
const CustomerPicker = lazy(() => import("../components/CustomerPicker.jsx").then((file) => ({ default: file.CustomerPicker })));

// The day, what is owed, and the two things done all day. On a computer the wheat field comes out of its colour.
function Band({ rows, children }) {
    const { t, date } = useLanguage();
    useTabName(t.menu.today);

    return (
        <div className="relative overflow-hidden rounded-panel bg-[#0c5a78] px-5 pt-4 pb-5 text-white computer:isolate computer:px-8 computer:pt-6 computer:pb-8 dark:bg-[#143d4e]">
            <Photo loading="lazy" className="absolute inset-y-0 end-0 -z-1 w-2/5 [mask-image:linear-gradient(to_right,transparent,#000_70%)] rtl:[mask-image:linear-gradient(to_left,transparent,#000_70%)] max-computer:hidden dark:brightness-60" />
            <h1 className="font-semibold">{t.menu.today}{t.comma}{date(today())}</h1>
            <dl className="mt-3 computer:mt-5 computer:flex">
                {rows.map(([label, value]) => (
                    <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-3 border-white/40 py-2.5 not-first:border-t computer:block computer:py-0 computer:not-first:ms-8 computer:not-first:border-s computer:not-first:border-t-0 computer:not-first:ps-8">
                        <dt className="computer:text-name">{label}</dt>
                        <dd className="ms-auto text-title leading-snug font-bold computer:text-[2rem]">{value ? <bdi key={value} dir="ltr" className="arrive">{value}</bdi> : <span aria-hidden="true" className="flex h-[1lh] items-center"><span className="skeleton h-[0.7em] w-[6em] bg-white/25!" /></span>}</dd>
                    </div>
                ))}
            </dl>
            {children}
        </div>
    );
}

// Something that waits for someone, with the way to it
function Waiting({ children, to, count }) {
    const { t } = useLanguage();

    return (
        <p className="mt-2 flex items-center justify-between gap-5 rounded-box bg-marker/40 px-4 font-semibold dark:bg-marker/18">
            <span>{children}</span>
            <Link to={to} className="touch font-semibold text-blue hover:underline">{t.today.see(count)}</Link>
        </p>
    );
}

const onBand = "computer:min-h-13 computer:bg-white computer:text-[#0c5a78] computer:hover:bg-[#dcebf0]";

// Shown until the first customer is saved
function FirstSteps({ user }) {
    const { t } = useLanguage();
    const grains = useGrains();

    return (
        <Message level="h2" title={t.today.welcome} text={t.today.welcomeHint}>
            <div className="mt-6 flex flex-wrap gap-2.5">
                {can(user, "PRODUCT_MANAGE") && grains.data?.length === 0 && <ButtonLink look="second" to="/stock">{t.grain.add}</ButtonLink>}
                {can(user, "CUSTOMER_MANAGE") && <ButtonLink to="/customers/new">{t.customers.add}</ButtonLink>}
            </div>
        </Message>
    );
}

function FindCustomer() {
    const { t } = useLanguage();
    const navigate = useNavigate();

    // The box itself says what it is for, so the label is only for screen readers
    return (
        <div className="w-full max-computer:mt-2 max-computer:mb-2 computer:w-73 [&_label]:sr-only [&_p]:hidden">
            <Suspense fallback={<input readOnly aria-label={t.customers.find} placeholder={t.customers.find} className={`${boxClass()} placeholder:text-second`} />}>
                <CustomerPicker label={t.customers.find} value={null} onChange={(customer) => customer && navigate(`/customers/${customer._id}`)} />
            </Suspense>
        </div>
    );
}

// The five customers with the largest amounts to pay. The longest bar is the largest amount.
function MostOwed({ from, canOpen }) {
    const { t } = useLanguage();

    return (
        <Section title={t.today.mostOwed} className="self-start rounded-panel bg-panel px-4.5 pt-2 pb-4 computer:px-6 computer:pb-5">
            <Loaded from={from}>
                {({ customers }) => {
                    const owing = customers.filter(({ currentBalance }) => currentBalance > 0);
                    if (!owing.length) return <p className="pt-1 pb-2 text-second">{t.today.nobodyOwes}</p>;

                    const Box = canOpen ? Link : "div";
                    return (
                        <>
                            <ol className="grid gap-1">
                                {owing.map(({ _id, name, currentBalance }, index) => (
                                    <li key={_id}>
                                        <Box to={canOpen ? `/customers/${_id}` : undefined} className={`block py-2.5 ${canOpen ? "press-row [--color-panel:var(--color-page)]" : ""}`}>
                                            <span className="flex items-baseline justify-between gap-4 text-name font-semibold">
                                                <bdi className="min-w-0 wrap-break-word">{name}</bdi>
                                                <bdi dir="ltr" className="shrink-0">{amount(currentBalance)}</bdi>
                                            </span>
                                            <span aria-hidden="true" className="mt-1.5 block h-2 rounded-full bg-line/50">
                                                <span className="grow block h-full rounded-full bg-in" style={{ width: `${Math.max(currentBalance / owing[0].currentBalance * 100, 2)}%`, "--late": `${150 + index * 60}ms` }} />
                                            </span>
                                        </Box>
                                    </li>
                                ))}
                            </ol>
                            <Link to="/reports?show=balances" className="touch mt-1 font-semibold text-blue hover:underline">{t.today.allBalances}</Link>
                        </>
                    );
                }}
            </Loaded>
        </Section>
    );
}

export default function Today() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [seesBalances, seesPayments, seesReceipts, seesCustomers, canWrite] =
        ["REPORT_VIEW", "PAYMENT_VIEW", "MOVEMENT_VIEW", "CUSTOMER_VIEW", "MOVEMENT_MANAGE"].map((permission) => can(user, permission));
    const day = today();

    const balances = useData("/report/get-customer-balances", { limit: 5 }, { enabled: seesBalances });
    const cheques = useData("/payment/get-all-payments", { chequeStatus: "PENDING", limit: 100 }, { enabled: seesPayments });
    const unfinished = useData("/inv/get-all-movements", { status: "DRAFT", limit: 1 }, { enabled: seesReceipts });
    const receipts = useData("/inv/get-all-movements", { from: day, to: day, limit: 50 }, { enabled: seesReceipts });

    if (!(seesBalances || seesPayments || seesReceipts || seesCustomers || canWrite)) {
        // Everyone has Today and Settings in the menu
        const hasPages = visibleMenu(user).length > 2;
        return <><Title>{t.menu.today}</Title><Message level="h2" title={hasPages ? t.today.useMenu : t.today.nothing} text={hasPages ? "" : t.problem.askOwner} /></>;
    }

    const summary = balances.data?.summary;
    // One payment can have more than one cheque
    const chequeCount = cheques.data?.payments.flatMap(({ breakdowns }) => breakdowns).filter(({ clearanceStatus }) => clearanceStatus === "PENDING").length;
    const unfinishedCount = unfinished.data?.pagination.totalMovements;
    // The waiting lines and both lists appear together, so nothing is pushed down
    const isWaiting = cheques.isLoading || unfinished.isLoading || receipts.isLoading;
    const isNewShop = balances.data?.pagination.total === 0;
    const amounts = seesBalances && !balances.isError ? [[t.today.theyOwe, summary && money(summary.totalReceivable)], [t.today.youOwe, summary && money(summary.totalPayable)]] : [];

    return (
        <>
            <Band rows={amounts}>
                {canWrite && !isNewShop && (
                    <div className="computer:mt-6 computer:max-w-130">
                        <Actions aboveMenu>
                            <ButtonLink to="/receipts/new?type=buy" className={onBand}>{t.receipt.buy}</ButtonLink>
                            <ButtonLink to="/receipts/new?type=sell" className={onBand}>{t.receipt.sell}</ButtonLink>
                        </Actions>
                    </div>
                )}
            </Band>
            {seesBalances && balances.isError && !summary && <p role="alert" className="mt-4 text-problem">{problemWords(t, balances.error)}</p>}
            {!isWaiting && (chequeCount > 0 || unfinishedCount > 0) && (
                <div className="mt-3">
                    {chequeCount > 0 && <Waiting count={chequeCount} to="/payments?show=waiting">{t.today.cheques(chequeCount)}</Waiting>}
                    {unfinishedCount > 0 && <Waiting count={unfinishedCount} to="/receipts?show=unfinished">{t.today.unfinished(unfinishedCount)}</Waiting>}
                </div>
            )}
            {isNewShop ? <FirstSteps user={user} /> : isWaiting ? <div className="mt-9"><LoadingRows /></div> : (
                <div key="lists" className={seesReceipts && seesBalances ? "computer:grid computer:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] computer:gap-x-12 computer:*:*:first:min-h-15" : ""}>
                    {seesReceipts ? (
                        <Section title={t.today.receipts} end={seesCustomers && <FindCustomer />}>
                            <Loaded from={receipts}>
                                {({ movements, pagination }) => (movements.length ? (
                                    <>
                                        <Rows>{movements.map((receipt) => <ReceiptRow key={receipt._id} receipt={receipt} wide={false} />)}</Rows>
                                        {pagination.totalPages > 1 && <Link to={`/receipts?from=${day}&to=${day}`} className="touch mt-2 font-semibold text-blue hover:underline">{t.today.allReceipts(pagination.totalMovements)}</Link>}
                                    </>
                                ) : (
                                    <div className="border-y border-line py-6">
                                        <p className="text-name font-semibold">{t.today.noReceipts}</p>
                                        {canWrite && <p className="mt-1 text-second">{t.today.noReceiptsHint}</p>}
                                    </div>
                                ))}
                            </Loaded>
                        </Section>
                    ) : seesCustomers && <div className="mt-8"><FindCustomer /></div>}
                    {seesBalances && <MostOwed from={balances} canOpen={seesCustomers} />}
                </div>
            )}
        </>
    );
}
