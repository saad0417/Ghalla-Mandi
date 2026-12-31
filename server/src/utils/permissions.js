// Whoever sees all reports sees the parts of them too
const includes = { REPORT_VIEW: ["STOCK_VIEW", "LEDGER_VIEW"] };

export const hasPermission = ({ role, permissions }, permission) =>
    role === "SUPER_ADMIN" || permissions.some((given) => given === permission || includes[given]?.includes(permission));
