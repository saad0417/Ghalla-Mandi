import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { useOutletContext, useParams } from "react-router";
import { toast } from "sonner";
import { Ask } from "../components/Ask.jsx";
import { Discard } from "../components/Back.jsx";
import { Button, TextButton } from "../components/Button.jsx";
import { Choice, Field, Tick } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { NewPassword } from "../components/NewPassword.jsx";
import { Actions, Title } from "../components/Page.jsx";
import { PasswordField } from "../components/PasswordField.jsx";
import { Problem } from "../components/Problem.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useSave, useTeam } from "../lib/data.js";
import { moveOnEnter, needText, useLeave } from "../lib/forms.js";
import { name, typePhone } from "../lib/format.js";
import { can, withParts } from "../lib/menu.js";

const groups = {
    customers: ["CUSTOMER_VIEW", "LEDGER_VIEW", "CUSTOMER_MANAGE"],
    receipts: ["MOVEMENT_VIEW", "MOVEMENT_MANAGE", "MOVEMENT_CANCEL"],
    payments: ["PAYMENT_VIEW", "PAYMENT_MANAGE", "PAYMENT_CANCEL"],
    loans: ["LOAN_VIEW", "LOAN_MANAGE"],
    stock: ["STOCK_VIEW", "PRODUCT_MANAGE"],
    reports: ["REPORT_VIEW"],
    books: ["ACCOUNT_VIEW", "JOURNAL_VIEW", "ACCOUNT_MANAGE"],
    settings: ["BANK_MANAGE", "USER_MANAGE", "ACTIVITY_VIEW"]
};
const everything = Object.values(groups).flat();

// Nobody can write or cancel what they cannot see
const needs = {
    LEDGER_VIEW: ["CUSTOMER_VIEW"],
    CUSTOMER_MANAGE: ["CUSTOMER_VIEW"],
    MOVEMENT_MANAGE: ["MOVEMENT_VIEW", "CUSTOMER_VIEW"],
    MOVEMENT_CANCEL: ["MOVEMENT_VIEW"],
    PAYMENT_MANAGE: ["PAYMENT_VIEW", "CUSTOMER_VIEW"],
    PAYMENT_CANCEL: ["PAYMENT_VIEW"],
    LOAN_MANAGE: ["LOAN_VIEW", "CUSTOMER_VIEW"],
    REPORT_VIEW: ["STOCK_VIEW", "LEDGER_VIEW"],
    JOURNAL_VIEW: ["ACCOUNT_VIEW"],
    ACCOUNT_MANAGE: ["ACCOUNT_VIEW"]
};

// A tick brings what it needs with it, and without that it goes away too
const add = (list, permission) => (list.includes(permission) ? list : (needs[permission] ?? []).reduce(add, [...list, permission]));
const remove = (list, permission) => Object.keys(needs)
    .filter((other) => list.includes(other) && needs[other].includes(permission))
    .reduce(remove, list.filter((item) => item !== permission));

// Ticked when the work is chosen. Everything can still be changed.
const usual = {
    MANAGER: everything.filter((permission) => !["USER_MANAGE", "ACTIVITY_VIEW"].includes(permission)),
    ACCOUNTANT: ["MOVEMENT_VIEW", "PAYMENT_MANAGE", "LOAN_VIEW", "REPORT_VIEW", "JOURNAL_VIEW", "ACCOUNT_MANAGE"].reduce(add, []),
    DATA_ENTRY: ["MOVEMENT_MANAGE"].reduce(add, [])
};

function Form({ person }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const queryClient = useQueryClient();
    const isMe = person?._id === user._id;
    const isOwner = user.role === "SUPER_ADMIN";
    const given = withParts(person?.permissions ?? []);
    const canGive = (permission) => add([], permission).every((part) => can(user, part) || given.includes(part));
    const usualOf = (role) => (usual[role] ?? []).filter(canGive);

    const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = useForm({
        defaultValues: {
            name: person?.name ?? "",
            email: person?.email ?? "",
            phone: person?.phone ?? "",
            password: "",
            role: person?.role ?? "DATA_ENTRY",
            permissions: person ? given : usualOf("DATA_ENTRY")
        }
    });
    const [role, permissions] = useWatch({ control, name: ["role", "permissions"] });
    const setPermissions = (list) => setValue("permissions", list, { shouldDirty: true });

    const { leave, blocker } = useLeave(isDirty);
    const goBack = () => leave("/settings", { replace: true });

    const saving = useSave(({ password, ...values }) => {
        const body = isMe ? { name: values.name, email: values.email, phone: values.phone } : values;
        return person
            ? request(`/user/update-details/${person._id}`, { method: "PATCH", body })
            : request("/user/register", { method: "POST", body: { ...body, password } });
    }, {
        onSuccess: (data, { email }) => {
            if (isMe) queryClient.invalidateQueries({ queryKey: ["user"] });
            toast.success(t.saved, { description: person ? undefined : t.settings.signsInWith(name(email.trim())) });
            goBack();
        }
    });
    const change = (path) => () => request(`/user/${path}/${person._id}`, { method: "PATCH" });

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={handleSubmit((values) => saving.mutate({ ...values, name: values.name.trim(), email: values.email.trim() }))} className="max-w-140">
            <Field isNeeded label={t.settings.name} autoComplete="off" error={errors.name && t.need.write} {...register("name", needText)} />
            <Field isNeeded label={t.signIn.email} hint={t.settings.emailHint} type="email" dir="ltr" autoComplete="off" className="rtl:text-right" error={errors.email && t.need.email} {...register("email", { required: true, pattern: /^\s*\S+@\S+\.\S+\s*$/ })} />
            <Field label={t.customers.phone} hint={t.optional} type="tel" dir="ltr" autoComplete="off" className="rtl:text-right" {...register("phone", { onChange: ({ target }) => { target.value = typePhone(target.value); } })} />
            {!person && <PasswordField isNeeded label={t.signIn.password} hint={t.settings.firstPassword} error={errors.password && t.need.password} {...register("password", { validate: (text) => text.trim().length >= 8 })} />}

            {!isMe && (
                <Choice
                    isNeeded
                    label={t.settings.work}
                    options={["DATA_ENTRY", "ACCOUNTANT", "MANAGER", isOwner && "SUPER_ADMIN"].filter(Boolean).map((value) => ({ value, text: t.settings.role[value] }))}
                    {...register("role", { onChange: ({ target }) => setPermissions(usualOf(target.value)) })}
                />
            )}
            {!isMe && <p aria-live="polite" className="-mt-2 mb-6 text-second">{t.settings.roleHint[role]}</p>}
            {!isMe && role !== "SUPER_ADMIN" && (
                <div className="mb-6">
                    <h2 className="mt-8 text-name font-semibold">{t.settings.whatCan}</h2>
                    <p className="mt-1 mb-4 text-second">{t.settings.whatCanHint}</p>
                    {Object.entries(groups).map(([group, list]) => {
                        const isFull = list.every((permission) => permissions.includes(permission));

                        return (
                            <fieldset key={group} className="mb-3 rounded-panel border-[1.5px] border-line px-4 pt-2 pb-3 computer:px-5">
                                <legend className="float-start flex min-h-11 items-center text-name font-bold">{group === "settings" ? t.settings.otherThings : t.menu[group]}</legend>
                                {list.length > 1 && list.every(canGive) && <TextButton className="float-end" onClick={() => setPermissions(list.reduce(isFull ? remove : add, permissions))}>{isFull ? t.settings.tickNone : t.settings.tickAll}</TextButton>}
                                <div className="clear-both">
                                    {list.map((permission) => (
                                        <Tick
                                            key={permission}
                                            className="items-start py-2"
                                            checked={permissions.includes(permission)}
                                            disabled={!canGive(permission)}
                                            onChange={({ target }) => setPermissions((target.checked ? add : remove)(permissions, permission))}
                                        >
                                            <span className={`block font-semibold ${canGive(permission) ? "" : "text-second"}`}>{t.permission[permission]}</span>
                                            <span className="block text-second">{t.permissionHint[permission]}</span>
                                        </Tick>
                                    ))}
                                </div>
                            </fieldset>
                        );
                    })}
                    {!isOwner && <p className="text-second">{t.settings.onlyYours}</p>}
                </div>
            )}

            <Problem error={saving.error} />
            <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : person ? t.saveChanges : t.settings.savePerson}</Button></Actions>
            <Discard to="/settings" className="mt-3 w-full" />

            {person && !isMe && (
                <div className="mt-8 flex flex-wrap gap-3 border-t border-line pt-6">
                    {isOwner && <NewPassword button={t.settings.setPassword} path={`/user/reset-password/${person._id}`} hint={t.settings.setPasswordHint} />}
                    <Ask
                        button={person.isActive ? t.settings.turnOff : t.settings.turnOn}
                        look={person.isActive ? "problem" : "main"}
                        title={person.isActive ? t.settings.turnOffAsk(name(person.name)) : t.settings.turnOnAsk(name(person.name))}
                        text={person.isActive ? t.settings.turnOffText : t.settings.turnOnText}
                        action={person.isActive ? t.turnOff : t.turnOn}
                        done={t.saved}
                        save={change(person.isActive ? "deactivate-user" : "reactivate-user")}
                    />
                    <Ask
                        button={t.settings.removePerson}
                        title={t.settings.removeAsk(name(person.name))}
                        text={t.settings.removeText}
                        action={t.remove}
                        done={t.settings.removed}
                        save={() => request(`/user/delete-user/${person._id}`, { method: "DELETE" })}
                        onDone={goBack}
                    />
                </div>
            )}
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

export default function PersonForm() {
    const { t } = useLanguage();
    const { id } = useParams();
    const team = useTeam();
    const person = id && team.data?.find(({ _id }) => _id === id);

    return (
        <>
            <Title tab={id ? person?.name ?? t.settings.team : t.settings.addPerson} back="/settings">{id ? <bdi>{person?.name ?? t.settings.team}</bdi> : t.settings.addPerson}</Title>
            {id ? (
                <Loaded from={team} loading={<LoadingBoxes />}>
                    {() => (person ? <Form key={id} person={person} /> : <Message level="h2" title={t.problem.gone} />)}
                </Loaded>
            ) : <Form />}
        </>
    );
}
