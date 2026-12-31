import { Link, useOutletContext, useParams, useSearchParams } from "react-router";
import { Ask } from "../components/Ask.jsx";
import { ButtonLink } from "../components/Button.jsx";
import { ChangePictures } from "../components/ChangePictures.jsx";
import { Ledger } from "../components/Ledger.jsx";
import { List } from "../components/Lists.jsx";
import { Loaded, LoadingPage } from "../components/Loading.jsx";
import { Filters, Section, Title } from "../components/Page.jsx";
import { Picture } from "../components/Picture.jsx";
import { PrintTop } from "../components/Print.jsx";
import { Facts } from "../components/Rows.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useBanks, useData } from "../lib/data.js";
import { money, name } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { balanceWords } from "../lib/words.js";

function Details({ customer, canChange }) {
    const { t, date } = useLanguage();
    const guarantor = useData(`/cust/getCustomerById/${customer.guarantor.customer}`, undefined, { retry: false });
    const { data: banks = [] } = useBanks();
    const bankOf = (id) => banks.find(({ _id }) => _id === id)?.bankName;

    return (
        <>
            <Section title={t.customers.details} end={canChange && <Link to="edit" className="touch font-semibold text-blue hover:underline">{t.change}</Link>}>
                <Facts isWords rows={[
                    [t.customers.number, customer.customerCode],
                    [t.customers.father, customer.fatherName && <bdi>{customer.fatherName}</bdi>],
                    [t.customers.phone, customer.phoneNumbers.map((phone) => <a key={phone} href={`tel:${phone}`} dir="ltr" className="flex w-fit items-center text-blue max-computer:min-h-11 max-computer:first:-mt-2.5 max-computer:last:-mb-2.5">{phone}</a>)],
                    [t.customers.cnic, <bdi key="cnic" dir="ltr">{customer.cnicNumber}</bdi>],
                    [t.customers.address, <bdi key="address">{customer.address}</bdi>],
                    [t.customers.type, t.customerType[customer.customerType]],
                    [t.customers.limit, money(customer.creditLimit)],
                    [t.customers.opening, t.customers.openingOn({ balance: balanceWords(t, customer.openingBalance), day: date(customer.openingBalanceDate) })],
                    [t.customers.guarantor, guarantor.data && (
                        <>
                            <Link to={`/customers/${guarantor.data._id}`} className="text-blue"><bdi>{guarantor.data.name}</bdi></Link>
                            {customer.guarantor.relation && `${t.comma}${t.relation[customer.guarantor.relation]}`}
                        </>
                    )]
                ]} />
            </Section>
            <Section
                title={t.customers.cnicPictures}
                end={canChange && (
                    <ChangePictures
                        button={t.picture.change}
                        path={`/cust/update-cnic-images/${customer._id}`}
                        fields={[{ name: "cnicFrontImage", label: t.customers.cnicFront }, { name: "cnicBackImage", label: t.customers.cnicBack }]}
                    />
                )}
            >
                <div className="grid grid-cols-2 gap-4 computer:max-w-150">
                    <Picture key={`front ${customer.cnicFrontImage}`} src={customer.cnicFrontImage} alt={t.customers.cnicFront} />
                    <Picture key={`back ${customer.cnicBackImage}`} src={customer.cnicBackImage} alt={t.customers.cnicBack} />
                </div>
            </Section>
            {customer.securityChecks.map((cheque) => (
                <Section
                    key={cheque._id}
                    title={t.customers.securityCheque}
                    end={canChange && (
                        <ChangePictures
                            button={cheque.securityChequeImage ? t.picture.change : t.picture.add}
                            path={`/cust/update-security-cheque-image/${customer._id}/${cheque._id}`}
                            fields={[{ name: "securityChequeImage", label: t.cheque.picture }]}
                        />
                    )}
                >
                    <Facts isWords rows={[
                        [t.cheque.number, <bdi key="number" dir="ltr">{cheque.chequeNumber}</bdi>],
                        [t.cheque.amount, money(cheque.amount)],
                        [t.bank.bank, bankOf(cheque.bank)],
                        [t.cheque.account, <bdi key="holder">{cheque.accountHolderName}</bdi>],
                        [t.cheque.date, date(cheque.chequeDate)],
                        [t.cheque.place, t.securityStatus[cheque.status]],
                        [t.notes, cheque.notes]
                    ]} />
                    {cheque.securityChequeImage && <div className="mt-4 max-w-72"><Picture src={cheque.securityChequeImage} alt={t.cheque.picture} /></div>}
                </Section>
            ))}
            {canChange && (
                <div className="mt-8">
                    <Ask
                        button={customer.isActive ? t.customers.turnOff : t.customers.turnOn}
                        look={customer.isActive ? "problem" : "main"}
                        title={customer.isActive ? t.customers.turnOffAsk(name(customer.name)) : t.customers.turnOnAsk(name(customer.name))}
                        text={customer.isActive ? t.customers.turnOffText : t.customers.turnOnText}
                        action={customer.isActive ? t.turnOff : t.turnOn}
                        done={t.saved}
                        save={() => request(`/cust/toggle-customer-activation/${customer._id}`, { method: "PATCH" })}
                    />
                </div>
            )}
        </>
    );
}

export default function Customer() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const { id } = useParams();
    const [params] = useSearchParams();
    const customer = useData(`/cust/getCustomerById/${id}`);

    const tabs = [
        can(user, "LEDGER_VIEW") && "ledger",
        can(user, "MOVEMENT_VIEW") && "receipts",
        can(user, "PAYMENT_VIEW") && "payments",
        can(user, "LOAN_VIEW") && "loans",
        "details"
    ].filter(Boolean);
    const [first] = tabs;
    const show = tabs.find((tab) => tab === params.get("show")) ?? first;
    const list = { ofCustomer: true, params: { customer: id, page: params.get("page") } };

    const actions = [
        can(user, "MOVEMENT_MANAGE") && [`/receipts/new?type=buy&customer=${id}`, t.receipt.buy],
        can(user, "MOVEMENT_MANAGE") && [`/receipts/new?type=sell&customer=${id}`, t.receipt.sell],
        can(user, "PAYMENT_MANAGE") && [`/payments/new?type=received&customer=${id}`, t.payment.receive],
        can(user, "PAYMENT_MANAGE") && [`/payments/new?type=paid&customer=${id}`, t.payment.pay]
    ].filter(Boolean);

    return (
        <Loaded from={customer} loading={<LoadingPage />}>
            {(data) => (
                <>
                    <PrintTop />
                    <Title tab={data.name} back="/customers"><bdi>{data.name}</bdi></Title>
                    <p className="-mt-2 mb-5 w-fit rounded-box bg-panel px-4 py-2 text-name font-bold computer:-mt-4">
                        {data.isActive ? balanceWords(t, data.currentBalance) : t.customers.isOff(balanceWords(t, data.currentBalance))}
                    </p>
                    {data.isActive && actions.length > 0 && (
                        <div className="mb-5 grid grid-cols-2 gap-2.5 computer:grid-cols-4 print:hidden">
                            {actions.map(([to, text]) => <ButtonLink key={to} to={to} look="second" className="px-2! max-computer:text-body!">{text}</ButtonLink>)}
                        </div>
                    )}
                    {tabs.length > 1 && <Filters label={t.customers.parts} name="show" options={tabs.map((tab) => ({ value: tab === first ? "" : tab, text: t.customerTabs[tab] }))} />}
                    <div className="mt-3">
                        {show === "ledger" && <Ledger customerId={id} />}
                        {show === "receipts" && <List kind="receipts" {...list} empty={{ title: t.receipt.none }} />}
                        {show === "payments" && <List kind="payments" {...list} empty={{ title: t.payment.none }} />}
                        {show === "loans" && <List kind="loans" {...list} empty={{ title: t.loan.none }} />}
                        {show === "details" && <Details customer={data} canChange={can(user, "CUSTOMER_MANAGE")} />}
                    </div>
                </>
            )}
        </Loaded>
    );
}
