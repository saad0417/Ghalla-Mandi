import { useOutletContext, useSearchParams } from "react-router";
import { BigLines } from "../components/BigLines.jsx";
import { Loaded } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Overview } from "../components/Overview.jsx";
import { Filters, Section, Title } from "../components/Page.jsx";
import { Period } from "../components/Period.jsx";
import { PrintLinks, PrintTop } from "../components/Print.jsx";
import { ProfitRows } from "../components/ProfitRows.jsx";
import { Facts, Pager, Row, Rows } from "../components/Rows.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { boxClass } from "../lib/box.js";
import { useData } from "../lib/data.js";
import { amount, dayOf, money, today } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { usePeriod } from "../lib/usePeriod.js";
import { sideWords } from "../lib/words.js";

// The totals and rows of one report. 100 rows a page, so most shops print everything on one go.
function Report({ path, rows, totals, row, empty }) {
    const [params] = useSearchParams();
    const report = useData(path, { limit: 100, page: params.get("page") }, { isList: true });

    return (
        <Loaded from={report}>
            {(data) => (data[rows].length ? (
                <>
                    <BigLines rows={totals(data.summary)} />
                    <div className="mt-5"><Rows>{data[rows].map(row)}</Rows></div>
                    <Pager pagination={data.pagination} />
                </>
            ) : <Message level="h2" title={empty} />)}
        </Loaded>
    );
}

function Balances() {
    const { t } = useLanguage();
    const user = useOutletContext();

    return (
        <Report
            path="/report/get-customer-balances"
            rows="customers"
            totals={(summary) => [[t.today.theyOwe, money(summary.totalReceivable)], [t.today.youOwe, money(summary.totalPayable)]]}
            row={({ _id, name, phoneNumbers, currentBalance, isActive }) => (
                <Row
                    key={_id}
                    to={can(user, "CUSTOMER_VIEW") ? `/customers/${_id}` : undefined}
                    title={name}
                    note={<><bdi dir="ltr">{phoneNumbers?.[0]}</bdi>{!isActive && `${t.comma}${t.turnedOff}`}</>}
                    end={money(currentBalance)}
                    state={sideWords(t, currentBalance)}
                />
            )}
            empty={t.customers.none}
        />
    );
}

function Unpaid() {
    const { t, date } = useLanguage();
    const user = useOutletContext();

    return (
        <Report
            path="/report/get-outstanding-receipts"
            rows="receipts"
            totals={(summary) => [[t.reports.willCome, money(summary.totalReceivable)], [t.reports.willGo, money(summary.totalPayable)]]}
            row={(receipt) => (
                <Row
                    key={receipt._id}
                    wide="list"
                    to={can(user, "MOVEMENT_VIEW") ? `/receipts/${receipt._id}` : undefined}
                    date={date(receipt.date)}
                    title={receipt.customer?.name}
                    note={receipt.paymentStatus === "PARTIAL" ? t.reports.partOf({ number: receipt.receiptNumber, total: money(receipt.netAmount) }) : receipt.receiptNumber}
                    end={amount(receipt.amountRemaining)}
                    state={receipt.direction === "RECEIVABLE" ? t.reports.theyPay : t.reports.youPay}
                />
            )}
            empty={t.reports.allPaid}
        />
    );
}

function Loans() {
    const { t, date } = useLanguage();
    const user = useOutletContext();

    return (
        <Report
            path="/report/get-outstanding-loans"
            rows="loans"
            totals={(summary) => [[t.reports.loansLeft, money(summary.totalRemaining)]]}
            row={(loan) => {
                const isLate = loan.dueDate && dayOf(loan.dueDate) < today();

                return (
                    <Row
                        key={loan._id}
                        wide="list"
                        to={can(user, "LOAN_VIEW") ? `/loans/${loan._id}` : undefined}
                        date={date(loan.loanDate)}
                        title={loan.customer?.name}
                        note={`${loan.dueDate ? t.loan.dueOn(date(loan.dueDate)) : t.loan.noDue}${t.comma}${loan.loanNumber}`}
                        end={amount(loan.remainingAmount)}
                        state={isLate ? t.reports.late : ""}
                        isMarked={isLate}
                    />
                );
            }}
            empty={t.reports.noLoans}
        />
    );
}

function Profit() {
    const { t, date } = useLanguage();
    const [period, setPeriod] = usePeriod();
    const profit = useData("/report/get-profit-report", period, { isList: true });

    // "1 Dec 2026" without its day
    const monthName = (month) => date(`${month}-01`).replace(/^\S+\s/, "");

    return (
        <>
            <div className="print:hidden"><Period value={period} onChange={setPeriod} max={today()} /></div>
            {(period.from || period.to) && <p className="mb-4 hidden print:block">{[period.from && `${t.from} ${date(period.from)}`, period.to && `${t.to} ${date(period.to)}`].filter(Boolean).join(t.comma)}</p>}
            <Loaded from={profit}>
                {({ summary, months }) => {
                    if (!months.length) return <Message level="h2" title={t.reports.noProfit} />;

                    return (
                        <>
                            <BigLines rows={[
                                [t.reports.commission, amount(summary.totalCommission)],
                                ...(summary.totalInterest ? [[t.reports.interest, amount(summary.totalInterest)]] : []),
                                [t.reports.costs, `−\u2060${amount(summary.totalExpenses)}`],
                                [summary.netProfit < 0 ? t.reports.loss : t.reports.profit, money(summary.netProfit)]
                            ]} />
                            <Section title={t.reports.byMonth}>
                                <ProfitRows rows={months.toReversed().map(({ month, commission, interest, expenses, netProfit }) => ({ name: monthName(month), profit: netProfit, note: t.reports.monthNote({ commission: amount(commission), interest: interest && amount(interest), costs: amount(expenses) }) }))} />
                            </Section>
                        </>
                    );
                }}
            </Loaded>
        </>
    );
}

function OneDay() {
    const { t, date } = useLanguage();
    const [params, setParams] = useSearchParams();
    const day = params.get("day") || today();
    const summary = useData("/report/get-daily-summary", { date: day }, { isList: true });

    const choose = ({ target: { value } }) => setParams((old) => {
        if (value) old.set("day", value);
        else old.delete("day");
        return old;
    }, { replace: true, preventScrollReset: true });

    const moneyRows = ({ cash, cheque, bankTransfer, total }) => [
        [t.method.CASH, amount(cash)],
        [t.method.CHEQUE, amount(cheque)],
        [t.method.BANK_TRANSFER, amount(bankTransfer)],
        [t.reports.together, <strong key="total">{money(total)}</strong>]
    ];

    return (
        <>
            <label className="block print:hidden computer:w-46">
                <span className="mb-1.5 block font-semibold">{t.day}</span>
                <input type="date" value={day} max={today()} onChange={choose} className={`${boxClass()} px-3`} />
            </label>
            <p className="hidden text-name print:block">{date(day)}</p>
            <Loaded from={summary}>
                {({ inward, outward, totalCommission, moneyIn, moneyOut }) => (
                    <div>
                        <Section title={t.menu.receipts} className="computer:w-[calc(50%-1.75rem)]">
                            <Facts rows={[
                                [t.reports.boughtCount(inward.count), amount(inward.amount)],
                                [t.reports.soldCount(outward.count), amount(outward.amount)],
                                [t.reports.commission, amount(totalCommission)]
                            ]} />
                        </Section>
                        <div className="computer:grid computer:grid-cols-2 computer:gap-14">
                            <Section title={t.reports.moneyIn}><Facts rows={moneyRows(moneyIn)} /></Section>
                            <Section title={t.reports.moneyOut}><Facts rows={moneyRows(moneyOut)} /></Section>
                        </div>
                    </div>
                )}
            </Loaded>
        </>
    );
}

const reports = { overview: Overview, balances: Balances, unpaid: Unpaid, loans: Loans, profit: Profit, day: OneDay };

export default function Reports() {
    const { t, date } = useLanguage();
    const [params] = useSearchParams();
    const show = Object.hasOwn(reports, params.get("show")) ? params.get("show") : "overview";
    const Shown = reports[show];
    const name = t.reports.names[show];

    return (
        <>
            <PrintTop />
            <Title tab={name} end={<PrintLinks />}>
                <span className="print:hidden">{t.menu.reports}</span>
                <span className="hidden print:inline">{name}</span>
            </Title>
            <Filters label={t.reports.which} name="show" options={Object.keys(reports).map((value) => ({ value: value === "overview" ? "" : value, text: t.reports.names[value] }))} />
            <div className="mt-4">
                <Shown key={show} />
            </div>
            <p className="mt-8 hidden text-second print:block">{t.printSign.printed(date(today()))}</p>
        </>
    );
}
