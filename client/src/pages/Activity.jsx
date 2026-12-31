import { useOutletContext, useSearchParams } from "react-router";
import { Field } from "../components/Field.jsx";
import { Loaded, LoadingRows } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Section, Title } from "../components/Page.jsx";
import { Pager, Row, Rows } from "../components/Rows.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData, useTeam } from "../lib/data.js";
import { dayOf, money, name } from "../lib/format.js";
import { can, canOpen } from "../lib/menu.js";

// Where the thing of a line can be seen
const pages = [[/movement|from-grain/, "/receipts"], [/payment|cheque-status|breakdown/, "/payments"], [/loan/, "/loans"], [/cust|cnic|security/, "/customers"], [/account|opening/, "/books"]];

const pageOf = (user, { action, record }) => {
    const [, path] = pages.find(([kind]) => kind.test(action)) ?? [];
    return record && path && !action.startsWith("delete") && canOpen(user, path) ? `${path}/${record}` : undefined;
};

function PersonFilter({ value, onChange }) {
    const { t } = useLanguage();
    const { data: people } = useTeam();

    if (!people) return null;

    return (
        <div className="computer:max-w-80">
            <Field as="select" label={t.activity.who} value={value} onChange={onChange}>
                <option value="">{t.activity.everyone}</option>
                {people.toSorted((a, b) => a.name.localeCompare(b.name)).map((person) => <option key={person._id} value={person._id}>{person.name}</option>)}
            </Field>
        </div>
    );
}

// Who did what, the newest first, day by day
export default function Activity() {
    const { t, date, time } = useLanguage();
    const user = useOutletContext();
    const [params, setParams] = useSearchParams();
    const person = params.get("person") ?? "";
    const list = useData("/activity/get-all-activities", { limit: 50, page: params.get("page"), user: person }, { isList: true, staleTime: 0 });

    return (
        <>
            <Title back="/settings">{t.activity.title}</Title>
            {can(user, "USER_MANAGE") && <PersonFilter value={person} onChange={({ target }) => setParams(target.value ? { person: target.value } : {}, { replace: true })} />}
            <Loaded from={list} loading={<LoadingRows />}>
                {({ activities, pagination }) => (activities.length ? (
                    <>
                        {[...new Set(activities.map(({ createdAt }) => dayOf(createdAt)))].map((day) => (
                            <Section key={day} title={date(day)} className="first-of-type:mt-2">
                                <Rows>
                                    {activities.filter(({ createdAt }) => dayOf(createdAt) === day).map((line) => (
                                        <Row
                                            key={line._id}
                                            to={pageOf(user, line)}
                                            title={t.did[line.action] ?? line.action}
                                            note={[line.recordName && name(line.recordName), line.customerName && name(line.customerName), line.amount > 0 && money(line.amount)].filter(Boolean).join(t.comma)}
                                            end={<bdi>{line.userName}</bdi>}
                                            state={time(line.createdAt)}
                                        />
                                    ))}
                                </Rows>
                            </Section>
                        ))}
                        <Pager pagination={pagination} />
                    </>
                ) : <Message level="h2" title={t.activity.none} />)}
            </Loaded>
        </>
    );
}
