import { useEffect, useRef } from "react";
import { useBlocker, useNavigate } from "react-router";
import { useLanguage } from "../i18n/useLanguage.js";
import { parseAmount } from "./format.js";

// Enter goes to the next box, like in the shop's old software. In the last box it goes to the save button.
export const moveOnEnter = (event) => {
    if (event.key !== "Enter" || event.defaultPrevented) return;

    const boxes = [...event.currentTarget.querySelectorAll("input, select, textarea, button[type=submit]")]
        .filter((box) => !box.disabled && box.offsetParent && box.type !== "file" && (box.type !== "radio" || box.checked));
    const next = boxes[boxes.indexOf(event.target) + 1];

    if (!boxes.includes(event.target) || !["INPUT", "SELECT"].includes(event.target.tagName) || !next) return;

    event.preventDefault();
    next.focus();
    next.select?.();
};

// The messages are keys of t.need, so they change with the language
export const needText = { validate: (text) => Boolean(text?.trim()) || "write" };
export const needChoice = { validate: (value) => Boolean(value) || "choose" };
export const needAmount = { validate: (text) => parseAmount(text) > 0 || "amount" };

const emptyWay = { method: "CASH", amount: "", bank: "", chequeNumber: "", chequeDate: "", accountHolderName: "", transactionId: "" };
export const newWay = (details) => ({ ...emptyWay, ...details });

export const totalOf = (ways) => ways.reduce((total, way) => total + Math.round((parseAmount(way.amount) || 0) * 100), 0) / 100;

// How the backend wants the money
export const toBreakdowns = (ways) => ways.map(({ method, amount, bank, chequeNumber, chequeDate, accountHolderName, transactionId }) => ({
    method,
    amount: parseAmount(amount),
    ...(method !== "CASH" && { bank }),
    ...(method === "CHEQUE" && { chequeNumber, chequeDate, accountHolderName }),
    ...(method === "BANK_TRANSFER" && { transactionId })
}));

// Asks before a half-written form is lost. The returned function leaves without asking, after saving.
export const useLeave = (isChanged) => {
    const { t } = useLanguage();
    const navigate = useNavigate();
    const isSaved = useRef(false);

    useBlocker(() => isChanged && !isSaved.current && !window.confirm(t.leave));

    useEffect(() => {
        if (!isChanged) return;

        const stop = (event) => { if (!isSaved.current) event.preventDefault(); };
        window.addEventListener("beforeunload", stop);
        return () => window.removeEventListener("beforeunload", stop);
    }, [isChanged]);

    return (...to) => {
        isSaved.current = true;
        navigate(...to);
    };
};
