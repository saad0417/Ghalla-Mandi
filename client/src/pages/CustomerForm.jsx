import { useRef, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { useParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { BankField } from "../components/BankField.jsx";
import { Button, TextButton } from "../components/Button.jsx";
import { CustomerPicker } from "../components/CustomerPicker.jsx";
import { AmountField, Choice, Field } from "../components/Field.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes } from "../components/Loading.jsx";
import { Actions, Section, Title } from "../components/Page.jsx";
import { PictureField } from "../components/Picture.jsx";
import { Problem } from "../components/Problem.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { useCustomers, useData, useSave } from "../lib/data.js";
import { moveOnEnter, needAmount, needChoice, needText, useLeave } from "../lib/forms.js";
import { amount, dayOf, name as nameOf, parseAmount, today, typeCnic, typePhone } from "../lib/format.js";

const relations = ["FATHER", "BROTHER", "UNCLE", "FRIEND", "BUSINESS_PARTNER", "OTHER"];
const statuses = ["HELD", "RETURNED", "DEPOSITED", "CLEARED", "BOUNCED"];
const newCheque = () => ({ chequeNumber: "", bank: "", accountHolderName: "", amount: "", chequeDate: today(), status: "HELD" });

const emptyCustomer = () => ({
    name: "", fatherName: "", phones: [{ number: "" }], cnicNumber: "", address: "", customerType: "", creditLimit: "",
    owes: "NOBODY", openingBalance: "", openingBalanceDate: today(), guarantor: null, relation: "", cheques: [newCheque()],
    cnicFrontImage: null, cnicBackImage: null, securityChequeImage: null
});

const fromSaved = (customer, guarantor) => ({
    ...emptyCustomer(),
    ...customer,
    fatherName: customer.fatherName ?? "",
    phones: customer.phoneNumbers.map((number) => ({ number })),
    creditLimit: amount(customer.creditLimit),
    guarantor,
    relation: customer.guarantor.relation ?? "",
    cheques: customer.securityChecks.map((cheque) => ({ ...cheque, amount: amount(cheque.amount), chequeDate: dayOf(cheque.chequeDate) }))
});

// A new customer is written in small steps, each with the boxes it has to check
const steps = [
    ["name", "phones", "cnicNumber", "address", "customerType"],
    ["openingBalance", "openingBalanceDate", "creditLimit", "guarantor", "relation"],
    ["cheques"],
    ["cnicFrontImage", "cnicBackImage"]
];

const toCheque = ({ _id, chequeNumber, bank, accountHolderName, amount, chequeDate, status }) =>
    ({ _id, chequeNumber, bank, accountHolderName, amount: parseAmount(amount), chequeDate, status });

const createCustomer = (values) => {
    const sign = { THEY: 1, WE: -1, NOBODY: 0 }[values.owes];
    const body = new FormData();
    const fields = {
        name: values.name.trim(),
        fatherName: values.fatherName.trim(),
        cnicNumber: values.cnicNumber,
        address: values.address.trim(),
        customerType: values.customerType,
        phoneNumbers: JSON.stringify(values.phones.map(({ number }) => number)),
        // The very first customer has nobody who can guarantee, the backend then accepts any id
        guarantor: JSON.stringify({ customer: values.guarantor?._id ?? "0".repeat(24), relation: values.relation || "OTHER" }),
        openingBalance: sign && sign * parseAmount(values.openingBalance),
        openingBalanceDate: values.openingBalanceDate,
        creditLimit: parseAmount(values.creditLimit),
        securityChecks: JSON.stringify(values.cheques.map(toCheque)),
        cnicFrontImage: values.cnicFrontImage,
        cnicBackImage: values.cnicBackImage
    };

    for (const [field, value] of Object.entries(fields)) body.append(field, value);
    if (values.securityChequeImage) body.append("securityChequeImage", values.securityChequeImage);

    return request("/cust/create-customer", { method: "POST", body });
};

const updateCustomer = (id, values) => request(`/cust/update-customer/${id}/all`, {
    method: "PATCH",
    body: {
        name: values.name.trim(),
        fatherName: values.fatherName.trim(),
        cnicNumber: values.cnicNumber,
        address: values.address.trim(),
        customerType: values.customerType,
        phoneNumbers: values.phones.map(({ number }) => number),
        creditLimit: parseAmount(values.creditLimit),
        ...(values.guarantor && { guarantor: { customer: values.guarantor._id, relation: values.relation || undefined } }),
        securityChecks: values.cheques.map(toCheque)
    }
});

function Form({ id, saved, isFirst }) {
    const { t } = useLanguage();
    const form = useForm({ defaultValues: saved ?? emptyCustomer() });
    const { register, control, handleSubmit, setValue, trigger, formState: { errors, isDirty } } = form;
    const phones = useFieldArray({ control, name: "phones" });
    const cheques = useFieldArray({ control, name: "cheques", keyName: "key" });
    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave((values) => (id ? updateCustomer(id, values) : createCustomer(values)), {
        onSuccess: (customer) => {
            toast.success(t.saved);
            leave(`/customers/${customer._id}?show=details`, { replace: true });
        }
    });

    const [step, setStep] = useState(0);
    const top = useRef(null);
    const isLast = Boolean(id) || step === steps.length - 1;
    const hides = (number) => !id && step !== number;

    const openStep = (number) => {
        setStep(number);
        setTimeout(() => {
            window.scrollTo(0, 0);
            top.current?.focus({ preventScroll: true });
        });
    };

    const next = async (event) => {
        event.preventDefault();
        if (await trigger(steps[step], { shouldFocus: true })) openStep(step + 1);
    };

    // A box can be emptied again after going back
    const save = handleSubmit((values) => saving.mutate(values), (wrong) => {
        const first = steps.findIndex((boxes) => boxes.some((name) => wrong[name]));
        if (hides(first)) setStep(first);
    });

    const words = (error) => error && t.need[error.message];
    const [owes, written] = useWatch({ control, name: ["owes", "cheques"] });
    const guarantorRules = saved && !saved.guarantor ? undefined : needChoice; // the very first customer has none
    const typed = (type) => ({ target }) => { target.value = type(target.value); };
    const box = (name, rules, type) => {
        const { onChange, ...props } = register(name, rules);
        return { ...props, onChange: (event) => { if (type) typed(type)(event); return onChange(event); } };
    };

    const picture = (name, label, isNeeded) => (
        <Controller name={name} control={control} rules={isNeeded && { validate: (file) => Boolean(file) || "picture" }} render={({ field }) => (
            <PictureField isNeeded={isNeeded} ref={field.ref} label={label} value={field.value} onChange={field.onChange} error={words(errors[name])} />
        )} />
    );

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={isLast ? save : next} className="max-w-150">
            {!id && (
                <div className="mb-7">
                    <p ref={top} tabIndex={-1} className="font-semibold outline-none">{t.stepOf({ step: step + 1, steps: steps.length })}</p>
                    <div aria-hidden="true" className="mt-2 grid grid-cols-4 gap-1.5">
                        {steps.map(([first], index) => <span key={first} className={`h-1.5 rounded-full transition-colors duration-250 ${index <= step ? "bg-fill" : "bg-line"}`} />)}
                    </div>
                </div>
            )}

            <div hidden={hides(0)}>
                <Field isNeeded label={t.customers.name} autoComplete="off" error={words(errors.name)} {...box("name", needText)} />
                <Field label={t.customers.father} hint={t.optional} autoComplete="off" {...box("fatherName")} />
                {phones.fields.map(({ id: key }, index) => (
                    <Field
                        isNeeded
                        key={key}
                        label={index ? t.customers.anotherPhone : t.customers.phone}
                        type="tel"
                        dir="ltr"
                        autoComplete="off"
                        className={index ? "rtl:pr-4 rtl:pl-24 rtl:text-right" : "rtl:text-right"}
                        error={words(errors.phones?.[index]?.number)}
                        end={index > 0 && <button type="button" onClick={() => phones.remove(index)} className="absolute inset-y-0 right-1 min-w-16 rtl:right-auto rtl:left-1 px-3 text-small font-semibold text-problem">{t.remove}</button>}
                        {...box(`phones.${index}.number`, { validate: (text) => text.replace(/\D/g, "").length >= 7 || "phone" }, typePhone)}
                    />
                ))}
                <TextButton className="-mt-4 mb-4" onClick={() => phones.append({ number: "" })}>{t.customers.addPhone}</TextButton>
                <Field isNeeded label={t.customers.cnic} inputMode="numeric" dir="ltr" autoComplete="off" placeholder="35202-1234567-1" className="placeholder:text-second rtl:text-right" error={words(errors.cnicNumber)} {...box("cnicNumber", { validate: (text) => /^\d{5}-\d{7}-\d$/.test(text) || "cnic" }, typeCnic)} />
                <Field isNeeded label={t.customers.address} autoComplete="off" error={words(errors.address)} {...box("address", needText)} />
                <Choice
                    isNeeded
                    label={t.customers.type}
                    columns="grid-cols-3"
                    options={["SELLER", "BUYER", "BOTH"].map((value) => ({ value, text: t.customerType[value] }))}
                    error={words(errors.customerType)}
                    {...register("customerType", needChoice)}
                />
            </div>

            <div hidden={hides(1)}>
                <Section title={t.customers.moneyTitle}>
                    {!id && (
                        <>
                            <Choice
                                isNeeded
                                label={t.customers.openingAsk}
                                columns="computer:grid-cols-3"
                                options={["NOBODY", "THEY", "WE"].map((value) => ({ value, text: t.opening[value] }))}
                                {...register("owes")}
                            />
                            {owes !== "NOBODY" && (
                                <div className="grid gap-x-4 computer:grid-cols-2">
                                    <AmountField isNeeded label={t.howMuch} error={words(errors.openingBalance)} {...register("openingBalance", needAmount)} />
                                    <Field isNeeded label={t.customers.openingDate} type="date" max={today()} error={words(errors.openingBalanceDate)} {...register("openingBalanceDate", needChoice)} />
                                </div>
                            )}
                        </>
                    )}
                    <AmountField isNeeded label={t.customers.limitAsk} hint={t.customers.limitHint} error={words(errors.creditLimit)} {...register("creditLimit", { validate: (text) => parseAmount(text) >= 0 || "amountOrZero" })} />
                </Section>

                {!isFirst && (
                    <Section title={t.customers.guarantor}>
                        <Controller name="guarantor" control={control} rules={guarantorRules} render={({ field }) => (
                            <CustomerPicker isNeeded={Boolean(guarantorRules)} ref={field.ref} label={t.customers.guarantorAsk} hint={t.customers.guarantorHint} value={field.value} onChange={field.onChange} error={words(errors.guarantor)} without={id} />
                        )} />
                        <Field isNeeded={Boolean(guarantorRules)} as="select" label={t.customers.relation} error={words(errors.relation)} {...register("relation", guarantorRules)}>
                            <option value="">{t.choose}</option>
                            {relations.map((relation) => <option key={relation} value={relation}>{t.relation[relation]}</option>)}
                        </Field>
                    </Section>
                )}
            </div>

            <div hidden={hides(2)}>
                <Section title={t.customers.securityCheque}>
                    {cheques.fields.map(({ key }, index) => {
                        const name = (field) => `cheques.${index}.${field}`;
                        const problem = (field) => words(errors.cheques?.[index]?.[field]);

                        return (
                            <div key={key} className={index ? "border-t border-line pt-5" : ""}>
                                <div className="grid gap-x-4 computer:grid-cols-2">
                                    <Field isNeeded label={t.cheque.number} dir="ltr" autoComplete="off" className="rtl:text-right" error={problem("chequeNumber")} {...register(name("chequeNumber"), needText)} />
                                    <AmountField isNeeded label={t.cheque.amount} error={problem("amount")} {...register(name("amount"), needAmount)} />
                                    <Field isNeeded label={t.cheque.date} type="date" error={problem("chequeDate")} {...register(name("chequeDate"), needChoice)} />
                                    <Field isNeeded label={t.cheque.holder} autoComplete="off" error={problem("accountHolderName")} {...register(name("accountHolderName"), needText)} />
                                </div>
                                <BankField isNeeded value={written[index]?.bank} error={problem("bank")} {...register(name("bank"), needChoice)} onAdded={(bank) => setValue(name("bank"), bank, { shouldValidate: true })} />
                                {id && (
                                    <Field isNeeded as="select" label={t.cheque.now} {...register(name("status"))}>
                                        {statuses.map((status) => <option key={status} value={status}>{t.securityStatus[status]}</option>)}
                                    </Field>
                                )}
                                {!id && index > 0 && <TextButton look="problem" className="-mt-2 mb-3" onClick={() => cheques.remove(index)}>{t.remove}</TextButton>}
                            </div>
                        );
                    })}
                    {!id && (
                        <>
                            <TextButton className="mb-4" onClick={() => cheques.append(newCheque())}>{t.cheque.another}</TextButton>
                            <div className="max-w-72">{picture("securityChequeImage", t.cheque.pictureOptional)}</div>
                        </>
                    )}
                </Section>
            </div>

            <div hidden={hides(3)}>
                {!id && (
                    <Section title={t.customers.cnicPictures}>
                        <div className="grid grid-cols-2 gap-x-4">
                            {picture("cnicFrontImage", t.customers.cnicFront, true)}
                            {picture("cnicBackImage", t.customers.cnicBack, true)}
                        </div>
                    </Section>
                )}
            </div>

            <Problem error={saving.error} isMissing={Object.keys(errors).length > 0} />
            <Actions>
                {!id && step > 0 && <Button look="second" onClick={() => openStep(step - 1)}>{t.previous}</Button>}
                <Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : id ? t.saveChanges : isLast ? t.customers.save : t.next}</Button>
            </Actions>
            <Discard to={id ? `/customers/${id}?show=details` : "/customers"} className="mt-3 w-full" />
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

function EditCustomer({ id }) {
    const { t } = useLanguage();
    const customer = useData(`/cust/getCustomerById/${id}`, undefined, { staleTime: 0, refetchOnWindowFocus: false });
    const guarantorId = customer.data?.guarantor.customer;
    const guarantor = useData(`/cust/getCustomerById/${guarantorId}`, undefined, { enabled: Boolean(guarantorId), retry: false });

    return (
        <>
            <Title tab={t.customers.edit} back={`/customers/${id}?show=details`}>{customer.data ? t.customers.editOf(nameOf(customer.data.name)) : t.customers.edit}</Title>
            <Loaded from={customer} loading={<LoadingBoxes count={6} />}>
                {(data) => (guarantor.isLoading ? <LoadingBoxes count={6} /> : <Form id={id} saved={fromSaved(data, guarantor.data ?? null)} />)}
            </Loaded>
        </>
    );
}

function NewCustomer() {
    const { t } = useLanguage();
    const anyone = useCustomers({ page: 1, limit: 1 });

    return (
        <>
            <Title back="/customers">{t.customers.add}</Title>
            <Loaded from={anyone} loading={<LoadingBoxes count={6} />}>
                {({ customers }) => <Form isFirst={!customers.length} />}
            </Loaded>
        </>
    );
}

export default function CustomerForm() {
    const { id } = useParams();
    return id ? <EditCustomer id={id} /> : <NewCustomer />;
}
