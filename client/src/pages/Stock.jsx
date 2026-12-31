import { useState } from "react";
import { useOutletContext } from "react-router";
import { BigLines } from "../components/BigLines.jsx";
import { Button } from "../components/Button.jsx";
import GrainForm from "../components/GrainForm.jsx";
import { Loaded } from "../components/Loading.jsx";
import { Message } from "../components/Message.jsx";
import { Actions, Title } from "../components/Page.jsx";
import { PrintLinks, PrintTop } from "../components/Print.jsx";
import { Facts, Row, Rows } from "../components/Rows.jsx";
import { Sheet } from "../components/Sheet.jsx";
import StockForm from "../components/StockForm.jsx";
import { useLanguage } from "../i18n/useLanguage.js";
import { useData, useGrains } from "../lib/data.js";
import { amount, money, name, quantity } from "../lib/format.js";
import { can } from "../lib/menu.js";
import { kilos } from "../lib/units.js";

// Every grain with what is left of it, the most valuable first
const toRows = (grains, counts) => {
    const isOf = (grain) => ({ product, unitOfMeasurement }) => product === grain._id && unitOfMeasurement === grain.unitOfMeasurement;
    // A grain whose unit was changed, or that was deleted, still has its old stock
    const others = counts.filter((count) => !grains.some((grain) => isOf(grain)(count)));

    return [
        ...grains.map((grain) => ({ grain, unit: grain.unitOfMeasurement, count: counts.find(isOf(grain)) })),
        ...others.map((count) => ({ grain: { _id: count.product + count.unitOfMeasurement, productName: count.productName, isActive: true }, unit: count.unitOfMeasurement, count, isOld: true }))
    ].toSorted((a, b) => (b.count?.stockValue ?? 0) - (a.count?.stockValue ?? 0) || a.grain.productName.localeCompare(b.grain.productName));
};

export default function Stock() {
    const { t } = useLanguage();
    const user = useOutletContext();
    const seesStock = can(user, "REPORT_VIEW");
    const canChange = can(user, "PRODUCT_MANAGE");
    const isOwner = user.role === "SUPER_ADMIN"; // only the owner says how much there is
    const grains = useGrains();
    const stock = useData("/report/get-stock-summary", undefined, { enabled: seesStock });
    const [open, setOpen] = useState(null); // one row, or {} for a new grain

    const amountOf = (count, unit) => t.amountOf({ quantity: quantity(count), unit });
    const { grain: openGrain, unit, count, isOld } = open ?? {};

    return (
        <>
            <PrintTop />
            <Title end={<div className="flex gap-6 print:hidden">
                {seesStock && <PrintLinks />}
                {canChange && <div className="max-computer:hidden"><Button onClick={() => setOpen({})}>{t.grain.add}</Button></div>}
            </div>}>{t.menu.stock}</Title>
            <Loaded from={seesStock && !stock.data ? stock : grains}>
                {() => {
                    if (!grains.data) return null;

                    const counts = stock.data ?? [];
                    const rows = toRows(grains.data, counts);
                    if (!rows.length) return <Message level="h2" title={t.grain.none} text={canChange ? t.grain.noneHint : t.problem.askOwner} />;

                    const maunds = counts.reduce((total, { quantityInStock, unitOfMeasurement }) => total + quantityInStock * (kilos[unitOfMeasurement] ?? 0), 0) / kilos.MAUND;
                    const worth = counts.reduce((total, { stockValue }) => total + stockValue, 0);

                    return (
                        <>
                            {counts.length > 0 && (
                                <div className="mb-6">
                                    <BigLines rows={[[t.grain.total, <bdi key="total">{amountOf(Math.round(maunds * 100) / 100, "MAUND")}</bdi>], [t.grain.worth, money(worth)]]} />
                                    <p className="mt-2 text-second">{t.grain.worthHint}</p>
                                </div>
                            )}
                            <Rows wide="stock" heads={seesStock && ["grain", "moved", "inStock", "worth"].map((head) => t.columns[head])}>
                                {rows.map((row) => (
                                    <Row
                                        key={row.grain._id}
                                        wide="stock"
                                        onClick={row.count || (canChange && !row.isOld) ? () => setOpen(row) : undefined}
                                        title={row.grain.productName}
                                        note={row.count ? t.grain.moved({ bought: quantity(row.count.quantityPurchased), sold: quantity(row.count.quantitySold) }) : seesStock ? t.grain.notMoved : t.unit[row.unit]}
                                        end={seesStock ? amountOf(row.count?.quantityInStock ?? 0, row.unit) : ""}
                                        state={!row.grain.isActive ? t.turnedOff : row.count && (row.count.quantityInStock <= 0 ? t.grain.noneLeft : row.count.averageRate > 0 ? amount(row.count.stockValue) : t.grain.noPrice)}
                                    />
                                ))}
                            </Rows>
                        </>
                    );
                }}
            </Loaded>
            {canChange && <div className="computer:hidden"><Actions aboveMenu><Button onClick={() => setOpen({})}>{t.grain.add}</Button></Actions></div>}
            <Sheet isOpen={Boolean(open)} onClose={() => setOpen(null)} title={openGrain ? name(openGrain.productName) : t.grain.add}>
                {count && (
                    <div className="mb-6">
                        <Facts rows={[
                            [t.grain.inStock, amountOf(count.quantityInStock, unit)],
                            [t.grain.bought, amountOf(count.quantityPurchased, unit)],
                            [t.grain.sold, amountOf(count.quantitySold, unit)],
                            [t.grain.byHand, count.quantityByHand !== 0 && amountOf(count.quantityByHand, unit)],
                            [t.grain.averageRate, count.averageRate > 0 && t.grain.rateFor({ rate: money(count.averageRate), unit })],
                            [t.grain.worth, count.averageRate > 0 && money(count.stockValue)]
                        ]} />
                    </div>
                )}
                {openGrain && isOwner && !isOld && <StockForm grain={openGrain} inStock={count?.quantityInStock ?? 0} onSaved={() => setOpen(null)} />}
                {open && canChange && !isOld && (
                    <>
                        {openGrain && <h3 className="mb-3 text-name font-bold">{t.grain.edit}</h3>}
                        <GrainForm grain={openGrain} isUsed={Boolean(openGrain) && stock.data?.some(({ product }) => product === openGrain._id)} onSaved={() => setOpen(null)} />
                    </>
                )}
            </Sheet>
        </>
    );
}
