import { useState } from "react";
import { useOutletContext } from "react-router";
import { Button } from "../components/Button.jsx";
import GrainForm from "../components/GrainForm.jsx";
import { Loaded } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title } from "../components/Page.jsx";
import { PrintLinks, PrintTop } from "../components/Print.jsx";
import { Row, Rows } from "../components/Rows.jsx";
import { Sheet } from "../components/Sheet.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData, useGrains } from "../lib/data.js";
import { quantity } from "../lib/format.js";
import { can } from "../lib/menu.js";

export default function Stock() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const seesStock = can(user, "REPORT_VIEW");
    const canChange = can(user, "PRODUCT_MANAGE");
    const grains = useGrains();
    const stock = useData("/report/get-stock-summary", undefined, { enabled: seesStock });
    const [open, setOpen] = useState(null); // a grain, or "new"

    const amountOf = (count, unit) => t.amountOf({ quantity: quantity(count), unit });

    return (
        <>
            <PrintTop />
            <Title end={<div className="flex gap-6 print:hidden">
                {seesStock && <PrintLinks />}
                {canChange && <div className="max-computer:hidden"><Button onClick={() => setOpen("new")}>{t.grain.add}</Button></div>}
            </div>}>{t.menu.stock}</Title>
            <Loaded from={seesStock && !stock.data ? stock : grains}>
                {() => {
                    const list = grains.data;
                    if (!list) return null;

                    const counts = stock.data ?? [];
                    // A grain whose unit was changed, or that was deleted, still has its old stock
                    const others = counts.filter(({ product, unitOfMeasurement }) => !list.some((grain) => grain._id === product && grain.unitOfMeasurement === unitOfMeasurement));
                    const rows = [
                        ...list.map((grain) => ({ grain, unit: grain.unitOfMeasurement, count: counts.find(({ product, unitOfMeasurement }) => product === grain._id && unitOfMeasurement === grain.unitOfMeasurement) })),
                        ...others.map((count) => ({ grain: { _id: count.product + count.unitOfMeasurement, productName: count.productName, isActive: true }, unit: count.unitOfMeasurement, count, isOld: true }))
                    ].toSorted((a, b) => a.grain.productName.localeCompare(b.grain.productName));

                    if (!rows.length) return <Message level="h2" title={t.grain.none} text={canChange ? t.grain.noneHint : t.problem.askOwner} />;

                    return (
                        <Rows>
                            {rows.map(({ grain, unit, count, isOld }) => (
                                <Row
                                    key={grain._id}
                                    onClick={canChange && !isOld ? () => setOpen(grain) : undefined}
                                    title={grain.productName}
                                    note={count ? t.grain.moved({ bought: quantity(count.quantityPurchased), sold: quantity(count.quantitySold) }) : seesStock ? t.grain.notMoved : t.unit[unit]}
                                    end={seesStock ? amountOf(count?.quantityInStock ?? 0, unit) : ""}
                                    state={grain.isActive ? "" : t.turnedOff}
                                />
                            ))}
                        </Rows>
                    );
                }}
            </Loaded>
            {canChange && <div className="computer:hidden"><Actions aboveMenu><Button onClick={() => setOpen("new")}>{t.grain.add}</Button></Actions></div>}
            <Sheet isOpen={Boolean(open)} onClose={() => setOpen(null)} title={open === "new" ? t.grain.add : t.grain.edit}>
                {open && <GrainForm grain={open === "new" ? undefined : open} isUsed={open !== "new" && stock.data?.some(({ product }) => product === open._id)} onSaved={() => setOpen(null)} />}
            </Sheet>
        </>
    );
}
