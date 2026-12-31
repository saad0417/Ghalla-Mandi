// "needs" lists the permissions of the backend. One of them is enough.
const menu = [
    { path: "/today", word: "today" },
    { path: "/receipts", word: "receipts", needs: ["MOVEMENT_VIEW"] },
    { path: "/payments", word: "payments", needs: ["PAYMENT_VIEW"] },
    { path: "/customers", word: "customers", needs: ["CUSTOMER_VIEW"] },
    { path: "/loans", word: "loans", needs: ["LOAN_VIEW"] },
    { path: "/stock", word: "stock", needs: ["REPORT_VIEW", "PRODUCT_MANAGE"] },
    { path: "/reports", word: "reports", needs: ["REPORT_VIEW"] },
    { path: "/books", word: "books", needs: ["ACCOUNT_VIEW", "JOURNAL_VIEW"] },
    { path: "/settings", word: "settings" }
];

export const can = (user, permission) => user.role === "SUPER_ADMIN" || user.permissions.includes(permission);

const isAllowed = (user, { needs }) => !needs || needs.some((permission) => can(user, permission));

export const visibleMenu = (user) => menu.filter((item) => isAllowed(user, item));

export const canOpen = (user, path) => {
    const item = menu.find((entry) => path === entry.path || path.startsWith(`${entry.path}/`));
    return !item || isAllowed(user, item);
};
