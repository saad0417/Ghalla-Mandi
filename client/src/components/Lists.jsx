import { useLanguage } from "../i18n/useLanguage.js";
import { useData } from "../lib/data.js";
import { amount } from "../lib/format.js";
import { loanState, paymentState, receiptState, receiptWords } from "../lib/words.js";
import { Loaded, LoadingRows } from "./Loading.jsx";
import { Message } from "./Message.jsx";
import { Pager, Row, Rows } from "./Rows.jsx";

// The same rows everywhere: in their own page, on Today and inside a customer.
// Inside a customer the row starts with the number, because the name is already known.

export const ReceiptRow = ({ receipt, ofCustomer, wide = "list" }) => {
    const { t, date } = useLanguage();

    return (
        <Row
            wide={wide}
            to={`/receipts/${receipt._id}`}
            date={wide && date(receipt.date)}
            title={ofCustomer ? receipt.receiptNumber : receipt.customer?.name}
            note={receiptWords(t, receipt)}
            end={amount(receipt.netAmount)}
            {...receiptState(t, receipt)}
        />
    );
};

export const PaymentRow = ({ payment, ofCustomer }) => {
    const { t, date } = useLanguage();

    return (
        <Row
            wide="list"
            to={`/payments/${payment._id}`}
            date={date(payment.date)}
            title={ofCustomer ? payment.voucherNumber : payment.customer?.name}
            note={<><span className="me-3 inline-block">{t.payment[payment.direction]}</span>{t.purpose[payment.purpose]}</>}
            end={amount(payment.totalAmount)}
            {...paymentState(t, payment)}
        />
    );
};

export const LoanRow = ({ loan, ofCustomer }) => {
    const { t, date } = useLanguage();

    return (
        <Row
            wide="list"
            to={`/loans/${loan._id}`}
            date={date(loan.loanDate)}
            title={ofCustomer ? loan.loanNumber : loan.customer?.name}
            note={loan.dueDate ? t.loan.dueOn(date(loan.dueDate)) : t.loan.noDue}
            end={amount(loan.principalAmount + (loan.interestAmount ?? 0))}
            {...loanState(t, loan)}
        />
    );
};

const kinds = {
    receipts: { path: "/inv/get-all-movements", rows: "movements", heads: ["what", "amount", "isPaid"], row: (receipt, ofCustomer) => <ReceiptRow key={receipt._id} receipt={receipt} ofCustomer={ofCustomer} /> },
    payments: { path: "/payment/get-all-payments", rows: "payments", heads: ["what", "amount", "how"], row: (payment, ofCustomer) => <PaymentRow key={payment._id} payment={payment} ofCustomer={ofCustomer} /> },
    loans: { path: "/loan/get-all-loans", rows: "loans", heads: ["due", "amount", "isRepaid"], row: (loan, ofCustomer) => <LoanRow key={loan._id} loan={loan} ofCustomer={ofCustomer} /> }
};

// A list from the backend, 25 at a time
export function List({ kind, params, ofCustomer, empty }) {
    const { t } = useLanguage();
    const { path, rows, heads, row } = kinds[kind];
    const list = useData(path, { limit: 25, ...params }, { isList: true });

    return (
        <Loaded from={list} loading={<LoadingRows isWide />}>
            {(data) => (data[rows].length ? (
                <div>
                    <Rows wide="list" heads={["date", ofCustomer ? "number" : "customer", ...heads].map((head) => t.columns[head])}>{data[rows].map((item) => row(item, ofCustomer))}</Rows>
                    <Pager pagination={data.pagination} />
                </div>
            ) : <Message level="h2" {...empty} />)}
        </Loaded>
    );
}
