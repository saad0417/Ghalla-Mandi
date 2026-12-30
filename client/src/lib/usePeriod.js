import { useSearchParams } from "react-router";

// The chosen days are kept in the address
export const usePeriod = () => {
    const [params, setParams] = useSearchParams();
    const period = { from: params.get("from") ?? "", to: params.get("to") ?? "" };

    const setPeriod = (days) => setParams((old) => {
        old.delete("page");
        for (const [name, day] of Object.entries(days)) {
            if (day) old.set(name, day);
            else old.delete(name);
        }
        return old;
    }, { replace: true, preventScrollReset: true });

    return [period, setPeriod];
};
