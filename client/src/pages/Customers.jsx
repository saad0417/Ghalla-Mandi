import { useOutletContext, useSearchParams } from "react-router";
import { ButtonLink } from "../components/Button.jsx";
import { Loaded, LoadingRows } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title } from "../components/Page.jsx";
import { Pager, Row, Rows } from "../components/Rows.jsx";
import { SearchBox } from "../components/SearchBox.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useCustomers } from "../lib/data.js";
import { money } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { sideWords } from "../lib/words.js";

export default function Customers() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const [params] = useSearchParams();
    const find = params.get("find") ?? "";
    const customers = useCustomers({ find, page: params.get("page") ?? 1 });

    return (
        <>
            <Title>{t.menu.customers}</Title>
            <div className="mb-5 gap-4 computer:flex">
                <div className="flex-1 computer:*:h-full"><SearchBox label={t.customers.find} /></div>
                {can(user, "CUSTOMER_MANAGE") && <Actions aboveMenu><ButtonLink to="/customers/new">{t.customers.add}</ButtonLink></Actions>}
            </div>
            <Loaded from={customers} loading={<LoadingRows isWide />}>
                {({ customers: rows, pagination }) => (rows.length ? (
                    <>
                        <Rows wide="people" heads={[t.columns.customer, t.customers.phone, "", t.columns.balance]}>
                            {rows.map(({ _id, name, phoneNumbers, currentBalance, isActive }) => (
                                <Row
                                    key={_id}
                                    wide="people"
                                    to={`/customers/${_id}`}
                                    title={name}
                                    note={<bdi>{phoneNumbers[0]}</bdi>}
                                    end={currentBalance === 0 ? "" : money(currentBalance)}
                                    state={isActive ? sideWords(t, currentBalance) : t.turnedOff}
                                />
                            ))}
                        </Rows>
                        <Pager pagination={pagination} />
                    </>
                ) : <Message level="h2" title={find ? t.customers.notFound : t.customers.none} text={find ? t.customers.findHint : t.customers.noneHint} />)}
            </Loaded>
        </>
    );
}
