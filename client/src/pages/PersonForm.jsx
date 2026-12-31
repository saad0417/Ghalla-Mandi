import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { useOutletContext, useParams } from "react-router";
import { toast } from "sonner";
import { Ask } from "../components/Ask.jsx";
import { Button } from "../components/Button.jsx";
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
import { can } from "../lib/menu.js";

const groups = {
    customers: ["CUSTOMER_VIEW", "CUSTOMER_MANAGE"],
    receipts: ["MOVEMENT_VIEW", "MOVEMENT_MANAGE", "MOVEMENT_CANCEL"],
    payments: ["PAYMENT_VIEW", "PAYMENT_MANAGE"],
    loans: ["LOAN_VIEW", "LOAN_MANAGE"],
    reports: ["REPORT_VIEW"],
    books: ["ACCOUNT_VIEW", "JOURNAL_VIEW", "ACCOUNT_MANAGE"],
    settings: ["PRODUCT_MANAGE", "BANK_MANAGE", "USER_MANAGE"]
};
const everything = Object.values(groups).flat();

// The pages for writing do not work without these
const needs = {
    CUSTOMER_MANAGE: ["CUSTOMER_VIEW"],
    MOVEMENT_MANAGE: ["MOVEMENT_VIEW", "CUSTOMER_VIEW"],
    MOVEMENT_CANCEL: ["MOVEMENT_VIEW"],
    PAYMENT_MANAGE: ["PAYMENT_VIEW", "CUSTOMER_VIEW"],
    LOAN_MANAGE: ["LOAN_VIEW", "CUSTOMER_VIEW"],
    JOURNAL_VIEW: ["ACCOUNT_VIEW"],
    ACCOUNT_MANAGE: ["ACCOUNT_VIEW"]
};

// Ticked at the start for a new person. Everything can still be changed.
const usual = {
    MANAGER: everything.filter((permission) => permission !== "USER_MANAGE"),
    ACCOUNTANT: ["CUSTOMER_VIEW", "MOVEMENT_VIEW", "PAYMENT_VIEW", "PAYMENT_MANAGE", "LOAN_VIEW", "REPORT_VIEW", "ACCOUNT_VIEW", "JOURNAL_VIEW", "ACCOUNT_MANAGE"],
    DATA_ENTRY: ["CUSTOMER_VIEW", "MOVEMENT_VIEW", "MOVEMENT_MANAGE"]
};

const add = (list, permission) => [...new Set([...list, permission, ...(needs[permission] ?? [])])];
const remove = (list, permission) => list.filter((item) => item !== permission && !needs[item]?.includes(permission));

function Form({ person }) {
    const { t } = useLanguage();
    const user = useOutletContext();
    const queryClient = useQueryClient();
    const isMe = person?._id === user._id;
    const isOwner = user.role === "SUPER_ADMIN";
    const canGive = (permission) => can(user, permission) || person?.permissions.includes(permission);
    const usualOf = (role) => (usual[role] ?? []).filter(canGive);

    const { register, control, handleSubmit, setValue, formState: { errors, isDirty } } = useForm({
        defaultValues: {
            name: person?.name ?? "",
            email: person?.email ?? "",
            phone: person?.phone ?? "",
            password: "",
            role: person?.role ?? "DATA_ENTRY",
            permissions: person?.permissions ?? usualOf("DATA_ENTRY")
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
        onSuccess: () => {
            if (isMe) queryClient.invalidateQueries({ queryKey: ["user"] });
            toast.success(t.saved);
            goBack();
        }
    });
    const change = (path) => () => request(`/user/${path}/${person._id}`, { method: "PATCH" });

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={handleSubmit((values) => saving.mutate({ ...values, name: values.name.trim(), email: values.email.trim() }))} className="max-w-140">
            <Field label={t.settings.name} autoComplete="off" error={errors.name && t.need.write} {...register("name", needText)} />
            <Field label={t.signIn.email} hint={t.settings.emailHint} type="email" dir="ltr" autoComplete="off" className="rtl:text-right" error={errors.email && t.need.email} {...register("email", { required: true, pattern: /^\s*\S+@\S+\.\S+\s*$/ })} />
            <Field label={t.customers.phone} hint={t.optional} type="tel" dir="ltr" autoComplete="off" className="rtl:text-right" {...register("phone", { onChange: ({ target }) => { target.value = typePhone(target.value); } })} />
            {!person && <PasswordField label={t.signIn.password} hint={t.settings.firstPassword} error={errors.password && t.need.password} {...register("password", { validate: (text) => text.trim().length >= 8 })} />}

            {!isMe && (
                <Choice
                    label={t.settings.work}
                    options={["DATA_ENTRY", "ACCOUNTANT", "MANAGER", isOwner && "SUPER_ADMIN"].filter(Boolean).map((value) => ({ value, text: t.settings.role[value] }))}
                    {...register("role", { onChange: ({ target }) => { if (!person) setPermissions(usualOf(target.value)); } })}
                />
            )}
            {!isMe && (role === "SUPER_ADMIN" ? <p className="mb-6 text-second">{t.settings.ownerCan}</p> : (
                <div className="mb-6">
                    <h2 className="mt-8 text-name font-semibold">{t.settings.whatCan}</h2>
                    <p className="mb-2 text-second">{t.settings.whatCanHint}</p>
                    {Object.entries(groups).map(([group, list]) => (
                        <fieldset key={group} className="border-t border-line py-3">
                            <legend className="float-start w-full font-semibold">{group === "settings" ? t.settings.otherThings : t.menu[group]}</legend>
                            <div className="clear-both">
                                {list.map((permission) => (
                                    <Tick
                                        key={permission}
                                        checked={permissions.includes(permission)}
                                        disabled={!canGive(permission)}
                                        onChange={({ target }) => setPermissions((target.checked ? add : remove)(permissions, permission))}
                                    >
                                        <span className={canGive(permission) ? "" : "text-second"}>{t.permission[permission]}</span>
                                    </Tick>
                                ))}
                            </div>
                        </fieldset>
                    ))}
                    {!isOwner && <p className="border-t border-line pt-3 text-second">{t.settings.onlyYours}</p>}
                </div>
            ))}

            <Problem error={saving.error} />
            <Actions><Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : person ? t.saveChanges : t.settings.savePerson}</Button></Actions>

            {person && !isMe && (
                <div className="mt-6 flex flex-wrap gap-x-8">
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
