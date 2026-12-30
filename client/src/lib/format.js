// Keeps "Rs 500" in one piece and in the right order inside Urdu text
const together = (text) => `\u2066${text}\u2069`;

export const amount = (value) => {
    const digits = Number.isInteger(value) ? 0 : 2;
    return Math.abs(value).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
};

export const signed = (value) => `${value < 0 ? "−\u2060" : ""}${amount(value)}`;

// A rate can be smaller than a paisa: 3,955 for a maund is 98.875 for a kilo
export const rate = (value) => value.toLocaleString("en-US", { minimumFractionDigits: Number.isInteger(value) ? 0 : 2, maximumFractionDigits: 4 });

export const money = (value) => together(`Rs\u00a0${amount(value)}`);
export const rateMoney = (value) => together(`Rs\u00a0${rate(value)}`);

export const quantity = (value) => value.toLocaleString("en-US", { maximumFractionDigits: 3 });

// Names can be in either language
export const name = (text) => `\u2068${text}\u2069`;

// Days are counted in Pakistan, like in the backend
export const dayOf = (value) => new Date(new Date(value).getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
export const today = () => dayOf(Date.now());

const toEnglishDigits = (text) => text
    .replace(/[۰-۹]/g, (digit) => digit.charCodeAt(0) - 0x6f0)
    .replace(/[٠-٩]/g, (digit) => digit.charCodeAt(0) - 0x660);

export const typeAmount = (text, decimals = 2) => {
    const [whole, ...rest] = toEnglishDigits(text).replace(/[^\d.]/g, "").split(".");
    const withCommas = whole.replace(/^0+(?=\d)/, "").replace(/\B(?=(\d{3})+$)/g, ",");

    return rest.length ? `${withCommas || "0"}.${rest.join("").slice(0, decimals)}` : withCommas;
};

export const parseAmount = (text) => (/\d/.test(text) ? Number(text.replace(/,/g, "")) : NaN);

// 35202-1234567-1
export const typeCnic = (text) => toEnglishDigits(text).replace(/\D/g, "").slice(0, 13).replace(/^(\d{5})(\d{1,7})(\d?).*/, (_, area, number, last) => [area, number, last].filter(Boolean).join("-"));

export const typePhone = (text) => toEnglishDigits(text).replace(/[^\d+ -]/g, "");
