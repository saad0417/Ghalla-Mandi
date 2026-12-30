import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "./api.js";

const search = (params = {}) => {
    const filled = Object.entries(params).filter(([, value]) => value !== undefined && value !== null && value !== "");
    return filled.length ? `?${new URLSearchParams(filled)}` : "";
};

const get = (path, params) => ({ signal }) => request(path + search(params), { signal });

// With isList the old rows stay until the new page or filter arrives
export const useData = (path, params, { isList, ...options } = {}) => useQuery({
    queryKey: [path, params],
    queryFn: get(path, params),
    placeholderData: isList && keepPreviousData,
    ...options
});

// One saved thing changes balances, stock and reports, so everything else is loaded again when it is next shown
export const useSave = (save, options) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: save,
        ...options,
        onSettled: () => queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== "user" })
    });
};

// The backend answers 404 when a list is empty
const emptyIfMissing = (empty) => (error) => {
    if (error.status === 404) return empty;
    throw error;
};

const all = async (path, name, signal, params) => {
    const rows = [];
    let page = 1, pages;

    do {
        const data = await request(path + search({ ...params, page, limit: 100 }), { signal });
        rows.push(...data[name]);
        pages = data.pagination.totalPages;
    } while (page++ < pages);

    return rows;
};

export const useGrains = (options) => useQuery({ queryKey: ["/product/"], queryFn: ({ signal }) => all("/product/", "products", signal), ...options });
export const useTeam = () => useQuery({ queryKey: ["/user/"], queryFn: ({ signal }) => all("/user/get-all-users", "users", signal) });

export const useBanks = () => useQuery({
    queryKey: ["/bank/"],
    queryFn: ({ signal }) => request("/bank/get-all-banks", { signal }).catch(emptyIfMissing([]))
});

// By name. find can be a part of the name, phone, CNIC or customer number.
export const useCustomers = ({ find, page, limit = 25 }, options) => useQuery({
    queryKey: ["/cust/", find, page, limit],
    queryFn: ({ signal }) => request("/cust/search-customers" + search({ search: find, page, limit }), { signal })
        .catch(emptyIfMissing({ customers: [], pagination: { currentPage: 1, totalPages: 0, totalCustomers: 0 } })),
    placeholderData: keepPreviousData,
    ...options
});

// Finished receipts of one customer that still need money, the oldest first.
// Money we pay goes to grain we bought, money we receive goes to grain we sold.
export const useUnpaid = (customer, direction, isAllowed) => useQuery({
    queryKey: ["/inv/get-all-movements", "unpaid", customer, direction],
    queryFn: async (context) => {
        const params = { customer, status: "POSTED", paymentStatus: "UNPAID,PARTIAL", movementType: direction === "PAID" ? "INWARD" : "OUTWARD" };
        return (await all("/inv/get-all-movements", "movements", context.signal, params)).reverse();
    },
    enabled: Boolean(customer && isAllowed)
});

export const useOpenLoans = (customer, isAllowed) => useQuery({
    queryKey: ["/loan/get-all-loans", "open", customer],
    queryFn: async (context) => (await all("/loan/get-all-loans", "loans", context.signal, { customer, status: "ACTIVE,PARTIALLY_REPAID" })).reverse(),
    enabled: Boolean(customer && isAllowed)
});

// Money is saved once even if the same form is sent twice. Works without https too, unlike randomUUID.
export const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, "0")).join("");
