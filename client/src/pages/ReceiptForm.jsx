import { useEffect, useState } from "react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { useOutletContext, useParams, useSearchParams } from "react-router";
import { toast } from "sonner";
import { Discard } from "../components/Back.jsx";
import { Button, TextButton } from "../components/Button.jsx";
import { CustomerPicker } from "../components/CustomerPicker.jsx";
import { AmountField, Choice, Field } from "../components/Field.jsx";
import { GrainField } from "../components/GrainField.jsx";
import { LeaveAsk } from "../components/LeaveAsk.jsx";
import { Loaded, LoadingBoxes } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title, TwoParts } from "../components/Page.jsx";
import { Problem } from "../components/Problem.jsx";
import { Sentence } from "../components/Sentence.jsx";
import { Slip } from "../components/Slip.jsx";
import { Sum } from "../components/Sum.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { request } from "../lib/api.js";
import { extraClass } from "../lib/box.js";
import { useData, useGrains, useSave } from "../lib/data.js";
import { moveOnEnter, needAmount, needChoice, useLeave } from "../lib/forms.js";
import { amount, dayOf, money, name, parseAmount, quantity, rate, rateMoney, today } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { calculateReceipt } from "../lib/receipt.js";
import { convertRate, unitsFor } from "../lib/units.js";
import { afterWords, chargeWords, itemWords } from "../lib/words.js";

const chargeTypes = ["LABOUR", "BARDANA", "TOLAI", "MARKET_FEE", "TRANSPORT", "OTHER"];
const commissionTypes = ["PERCENTAGE", "FIXED_PER_UNIT", "FIXED_PER_RECEIPT"];
const newItem = () => ({ product: "", unitOfMeasurement: "MAUND", quantity: "", ratePerUnit: "" });

const emptyReceipt = (type, customer) => ({
    movementType: type === "sell" ? "OUTWARD" : "INWARD", customer, items: [newItem()],
    commissionType: "PERCENTAGE", commissionValue: "", charges: [], date: today(), vehicleNumber: "", notes: ""
});

const fromDraft = (draft, customer) => ({
    movementType: draft.movementType,
    customer,
    items: draft.items.map((item) => ({ product: item.product, unitOfMeasurement: item.unitOfMeasurement, quantity: quantity(item.quantity), ratePerUnit: rate(item.ratePerUnit), qualityNote: item.qualityNote })),
    commissionType: draft.commissionType,
    commissionValue: quantity(draft.commissionValue),
    // An older draft has only the amount of its bags, so that is the price of one
    charges: draft.charges.map((charge) => ({ ...charge, amount: amount(charge.amount), quantity: quantity(charge.quantity ?? 1), ratePerUnit: rate(charge.ratePerUnit ?? charge.amount), label: charge.label ?? "" })),
    date: dayOf(draft.date),
    vehicleNumber: draft.vehicleNumber ?? "",
    notes: draft.notes ?? ""
});

// Bags are counted and have a price each. The other charges are one amount.
const isBags = (charge) => charge?.chargeType === "BARDANA";
const toAmount = (charge) => {
    if (!isBags(charge)) return { amount: parseAmount(charge.amount) };
    const [count, price] = [parseAmount(charge.quantity), parseAmount(charge.ratePerUnit)];
    return { quantity: count, ratePerUnit: price, amount: Math.round(count * price * 100) / 100 };
};

// Numbers for the preview and for the backend
const toReceipt = ({ customer, items, commissionValue, charges, ...rest }) => ({
    ...rest,
    customer: customer?._id,
    items: items.map((item) => ({ ...item, quantity: parseAmount(item.quantity), ratePerUnit: parseAmount(item.ratePerUnit) })),
    commissionValue: parseAmount(commissionValue),
    charges: charges.map(({ chargeType, borneBy, label, ...charge }) => ({ chargeType, borneBy, ...toAmount({ chargeType, ...charge }), ...(label && { label }) }))
});

// Redrawn while typing. The boxes are not.
function Preview({ control, grains, onCommission }) {
    const { t } = useLanguage();
    const values = useWatch({ control });
    const receipt = toReceipt(values);
    const { lineTotals, commissionAmount, netAmount } = calculateReceipt(receipt);
    const isBuy = receipt.movementType === "INWARD";
    const sign = isBuy ? "−" : "+";
    const { customer } = values;

    const lines = receipt.items
        .map((item, index) => ({ ...item, grain: grains.find(({ _id }) => _id === item.product), lineTotal: lineTotals[index] }))
        .filter(({ grain, quantity: count }) => grain && count > 0)
        .map(({ grain, ...line }) => ({ ...line, what: itemWords(t, { ...grain, ...line }) }));

    if (!lines.length) return <p className="py-2 text-second">{t.receipt.previewHint}</p>;

    const [first] = lines;
    const parts = {
        what: lines.length > 1 ? t.andMore({ first: first.what, more: lines.length - 1 }) : first.what,
        name: customer && name(customer.name),
        rate: lines.length === 1 && first.ratePerUnit > 0 && rateMoney(first.ratePerUnit)
    };
    const balance = customer?.currentBalance + (isBuy ? -netAmount : netAmount);

    return (
        <>
            <p className="mb-5 text-name leading-snug wrap-break-word computer:text-[1.6rem]"><Sentence parts={isBuy ? t.receipt.sentenceBuy(parts) : t.receipt.sentenceSell(parts)} /></p>
            <Sum
                rows={[
                    ...lines.map(({ what, lineTotal }) => ({ label: what, value: amount(lineTotal) })),
                    {
                        label: Number.isNaN(receipt.commissionValue) ? t.receipt.commission : t.receipt.commissionWords({ type: receipt.commissionType, value: values.commissionValue }),
                        end: <button type="button" onClick={onCommission} className="ms-2 min-h-11 font-semibold text-blue hover:underline">{t.change}</button>,
                        value: `${sign} ${amount(commissionAmount)}`
                    },
                    ...receipt.charges.filter(({ borneBy, amount: charge }) => borneBy === "CUSTOMER" && charge > 0).map((charge) => ({ label: chargeWords(t, charge), value: `${sign} ${amount(charge.amount)}` }))
                ]}
                total={isBuy ? t.receipt.youPay : t.receipt.theyPay}
                value={money(netAmount)}
            />
            {netAmount < 0 && <p className="mt-2 text-problem">{t.receipt.belowZero}</p>}
            {Number.isFinite(balance) && netAmount >= 0 && <p className="mt-2 text-second">{afterWords(t, customer.name, Math.round(balance * 100) / 100)}</p>}
            {!isBuy && balance > customer?.creditLimit && <p className="mt-2 font-medium text-problem">{t.receipt.overLimit(money(customer.creditLimit))}</p>}
        </>
    );
}

function Form({ id, back, saved, grains, isAsked: isTypeAsked }) {
    const { t, date } = useLanguage();
    const user = useOutletContext();
    const { register, control, handleSubmit, setValue, setFocus, getValues, formState: { errors, isDirty, dirtyFields } } = useForm({ defaultValues: saved });
    const items = useFieldArray({ control, name: "items" });
    const charges = useFieldArray({ control, name: "charges" });
    const [type, customer, chosen, writtenCharges, commissionType, day] = useWatch({ control, name: ["movementType", "customer", "items", "charges", "commissionType", "date"] });
    const [isCommissionOpen, setIsCommissionOpen] = useState(false);
    const [isMoreOpen, setIsMoreOpen] = useState(Boolean(saved.vehicleNumber || saved.notes));
    const isBuy = type === "INWARD";

    // The commission of this customer's last receipt is written already
    const last = useData("/inv/get-all-movements", { customer: customer?._id, limit: 1 }, { enabled: Boolean(customer && !id) });
    const lastReceipt = customer && last.data?.movements[0];
    const isAsked = isCommissionOpen || Boolean(errors.commissionValue) || Boolean(customer && !id && last.data && !lastReceipt);

    useEffect(() => {
        if (id || !lastReceipt || dirtyFields.commissionValue || dirtyFields.commissionType) return;
        setValue("commissionType", lastReceipt.commissionType);
        setValue("commissionValue", quantity(lastReceipt.commissionValue));
    }, [id, lastReceipt, dirtyFields, setValue]);

    const { leave, blocker } = useLeave(isDirty);
    const saving = useSave(async ({ values, isFinal }) => {
        const body = toReceipt(values);
        const receipt = await (id
            ? request(`/inv/update-movement/${id}`, { method: "PATCH", body })
            : request("/inv/create-movement", { method: "POST", body }));

        if (!isFinal) return { receipt };

        // If it cannot be finished it stays under "Not finished", with the reason
        try {
            return { receipt: await request(`/inv/post-movement/${receipt._id}`, { method: "PATCH" }), isFinished: true };
        } catch ({ status, message }) {
            return { receipt, problem: { status, message } };
        }
    }, {
        onSuccess: ({ receipt, problem, isFinished }) => {
            if (!problem) toast.success(isFinished ? t.receipt.savedDone : t.receipt.savedLater, { description: [customer && name(customer.name), money(receipt.netAmount)].filter(Boolean).join(t.comma) });
            leave(`/receipts/${receipt._id}`, { replace: true, state: { isNew: true, problem } });
        }
    });
    const save = (isFinal) => handleSubmit((values) => saving.mutate({ values, isFinal }));

    const words = (error) => error && t.need[error.message];
    const unitOf = (product) => grains.find(({ _id }) => _id === product)?.unitOfMeasurement;

    // A new grain starts with its own unit
    const chooseUnit = (index, unit) => unit && setValue(`items.${index}.unitOfMeasurement`, unit);

    // A rate that is written already is changed with the unit, so the grain keeps its price
    const changeRate = (index, from, to) => {
        const written = parseAmount(getValues(`items.${index}.ratePerUnit`));
        if (written > 0) setValue(`items.${index}.ratePerUnit`, rate(convertRate(written, from, to)));
    };

    const openCommission = () => {
        setIsCommissionOpen(true);
        setTimeout(() => setFocus("commissionValue", { shouldSelect: true }));
    };

    const checkCommission = (text) => {
        const value = parseAmount(text);
        const kind = getValues("commissionType");

        if (!(value >= 0)) return "amountOrZero";
        if (kind === "PERCENTAGE" && value > 100) return "percent";
        if (kind === "FIXED_PER_UNIT" && new Set(getValues("items").map((item) => item.unitOfMeasurement)).size > 1) return "sameUnit";
        return true;
    };

    return (
        <form noValidate onKeyDown={moveOnEnter} onSubmit={save(true)}>
            <TwoParts paper={
                <Slip kind={t.ticket[type]} day={day && date(day)}>
                    <div aria-live="polite" aria-atomic="false"><Preview control={control} grains={grains} onCommission={openCommission} /></div>
                </Slip>
            } end={
                <>
                    <Problem error={saving.error} isMissing={Object.keys(errors).length > 0} />
                    <Actions isStacked>
                        <Button look="second" busy={saving.isPending} onClick={save(false)}>{t.receipt.later}</Button>
                        <Button type="submit" busy={saving.isPending}>{saving.isPending ? t.saving : t.receipt.save}</Button>
                    </Actions>
                    <Discard to={back} className="mt-3 w-full" />
                </>
            }>
                {isTypeAsked && <Choice isNeeded label={t.receipt.buyOrSell} options={[{ value: "INWARD", text: t.receipt.buy }, { value: "OUTWARD", text: t.receipt.sell }]} {...register("movementType")} />}
                <Controller name="customer" control={control} rules={needChoice} render={({ field }) => (
                    <CustomerPicker isNeeded ref={field.ref} label={isBuy ? t.receipt.whoFrom : t.receipt.whoTo} value={field.value} onChange={field.onChange} error={words(errors.customer)} />
                )} />
                {isBuy && customer?.currentBalance > 0 && (
                    <p className="arrive mb-6 rounded-panel bg-panel px-4.5 py-3">
                        <span className="block font-bold">{t.grainPay.hasToPay({ name: name(customer.name), amount: money(customer.currentBalance) })}</span>
                        {can(user, "PAYMENT_MANAGE") && <span className="block text-second">{t.grainPay.later}</span>}
                    </p>
                )}
                {items.fields.map(({ id: key }, index) => {
                    const { product, unitOfMeasurement: unit = "MAUND" } = chosen[index] ?? {};
                    const problem = (field) => words(errors.items?.[index]?.[field]);

                    return (
                        <div key={key} className={index ? "border-t border-line pt-5" : ""}>
                            <div className="grid grid-cols-2 gap-x-4">
                                <GrainField isNeeded grains={grains} value={product} error={problem("product")} {...register(`items.${index}.product`, { ...needChoice, onChange: ({ target }) => chooseUnit(index, unitOf(target.value)) })} onAdded={(grain) => { setValue(`items.${index}.product`, grain._id, { shouldValidate: true, shouldDirty: true }); chooseUnit(index, grain.unitOfMeasurement); }} />
                                <Field isNeeded key={unit === "PIECE" ? "pieces" : "weight"} as="select" label={t.receipt.countedIn} {...register(`items.${index}.unitOfMeasurement`, { onChange: ({ target }) => changeRate(index, unit, target.value) })}>
                                    {unitsFor(unit).map((choice) => <option key={choice} value={choice}>{t.unitWeight[choice]}</option>)}
                                </Field>
                                <AmountField isNeeded decimals={3} label={t.receipt.howMany(t.unit[unit])} error={problem("quantity")} {...register(`items.${index}.quantity`, needAmount)} />
                                <AmountField isNeeded decimals={4} label={t.receipt.rateFor(t.oneUnit[unit])} error={problem("ratePerUnit")} {...register(`items.${index}.ratePerUnit`, needAmount)} />
                            </div>
                            {items.fields.length > 1 && <TextButton look="problem" className="-mt-4 mb-3" onClick={() => items.remove(index)}>{t.receipt.removeGrain}</TextButton>}
                        </div>
                    );
                })}

                {isAsked && (
                    <div className="grid gap-x-4 computer:grid-cols-2">
                        <Field isNeeded as="select" label={t.receipt.commissionHow} {...register("commissionType", { deps: "commissionValue" })}>
                            {commissionTypes.map((kind) => <option key={kind} value={kind}>{t.commissionType[kind]}</option>)}
                        </Field>
                        <AmountField isNeeded label={commissionType === "PERCENTAGE" ? t.receipt.commissionPercent : t.receipt.commissionMoney} error={words(errors.commissionValue)} {...register("commissionValue", { validate: checkCommission })} />
                    </div>
                )}

                {charges.fields.map(({ id: key }, index) => (
                    <div key={key} className="border-t border-line pt-5">
                        <div className="grid grid-cols-2 gap-x-4">
                            <div className={isBags(writtenCharges[index]) ? "col-span-2" : ""}>
                                <Field isNeeded as="select" label={t.receipt.whichCharge} {...register(`charges.${index}.chargeType`)}>
                                    {chargeTypes.map((kind) => <option key={kind} value={kind}>{t.charge[kind]}</option>)}
                                </Field>
                            </div>
                            {isBags(writtenCharges[index]) ? (
                                <>
                                    <AmountField isNeeded key="count" decimals={0} label={t.receipt.howManyBags} error={words(errors.charges?.[index]?.quantity)} {...register(`charges.${index}.quantity`, needAmount)} />
                                    <AmountField isNeeded key="price" label={t.receipt.bagRate} error={words(errors.charges?.[index]?.ratePerUnit)} {...register(`charges.${index}.ratePerUnit`, needAmount)} />
                                </>
                            ) : <AmountField isNeeded key="amount" label={t.howMuch} error={words(errors.charges?.[index]?.amount)} {...register(`charges.${index}.amount`, needAmount)} />}
                        </div>
                        {writtenCharges[index]?.chargeType === "OTHER" && <Field label={t.receipt.chargeName} hint={t.optional} autoComplete="off" {...register(`charges.${index}.label`)} />}
                        <Choice isNeeded label={t.receipt.whoPaysCharge} options={[{ value: "CUSTOMER", text: t.receipt.customerPays }, { value: "AARTI", text: t.receipt.wePayCharge }]} {...register(`charges.${index}.borneBy`)} />
                        <TextButton look="problem" className="-mt-2 mb-3" onClick={() => charges.remove(index)}>{t.receipt.removeCharge}</TextButton>
                    </div>
                ))}

                {isMoreOpen && (
                    <div className="arrive">
                        <div className="grid grid-cols-2 gap-x-4">
                            <Field isNeeded label={t.day} type="date" max={today()} error={words(errors.date)} {...register("date", needChoice)} />
                            <Field label={t.receipt.truck} autoComplete="off" {...register("vehicleNumber")} />
                        </div>
                        <Field as="textarea" rows={2} label={t.notes} {...register("notes")} />
                    </div>
                )}

                <div className="mb-6 flex flex-wrap gap-2.5">
                    <TextButton className={extraClass} onClick={() => items.append(newItem())}>{t.receipt.addGrain}</TextButton>
                    <TextButton className={extraClass} onClick={() => charges.append({ chargeType: "LABOUR", amount: "", quantity: "", ratePerUnit: "", borneBy: "CUSTOMER", label: "" })}>{t.receipt.addCharge}</TextButton>
                    {!isMoreOpen && <TextButton className={extraClass} onClick={() => setIsMoreOpen(true)}>{t.receipt.more}</TextButton>}
                </div>
            </TwoParts>
            <LeaveAsk blocker={blocker} />
        </form>
    );
}

export default function ReceiptForm() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const { id } = useParams();
    const [params] = useSearchParams();
    const grains = useGrains();
    const draft = useData(`/inv/get-movement-by-id/${id}`, undefined, { enabled: Boolean(id), staleTime: 0, refetchOnWindowFocus: false });
    const customerId = id ? draft.data?.customer?._id : params.get("customer");
    const customer = useData(`/cust/getCustomerById/${customerId}`, undefined, { enabled: Boolean(customerId) && can(user, "CUSTOMER_VIEW"), refetchOnWindowFocus: false });

    // The button that opened the form already said it, so it is not asked again
    const type = { buy: t.receipt.buy, sell: t.receipt.sell }[params.get("type")];
    const back = id ? `/receipts/${id}` : "/receipts";
    const loading = <LoadingBoxes count={4} />;
    const isWaiting = customer.isLoading || (id && draft.isFetching && !draft.isFetchedAfterMount);

    return (
        <>
            <Title back={back}>{id ? t.receipt.edit : type ?? t.receipt.new}</Title>
            <Loaded from={id && !draft.data ? draft : grains} loading={loading}>
                {() => {
                    if (isWaiting || !grains.data) return loading;
                    if (id && draft.data.status !== "DRAFT") return <Message level="h2" title={t.receipt.notDraft} />;

                    const person = customer.data ?? draft.data?.customer ?? null;
                    return <Form key={id ?? "new"} id={id} back={back} isAsked={Boolean(id) || !type} grains={grains.data} saved={id ? fromDraft(draft.data, person) : emptyReceipt(params.get("type"), person)} />;
                }}
            </Loaded>
        </>
    );
}
