import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { request } from "./api.js";

const key = ["user"];

// data is undefined while loading, null when the sign-in has ended, false after pressing "Sign out"
const userQuery = {
    queryKey: key,
    staleTime: Infinity,
    queryFn: () => request("/auth/get-current-user").catch((error) => {
        if (error.status === 401) return null;
        throw error;
    })
};

export const useUser = () => useQuery(userQuery);

// Asks who is signed in while the page itself is still on its way
export const askUserEarly = (queryClient) => {
    if (localStorage.getItem("signedIn")) queryClient.prefetchQuery(userQuery);
};

// Also forgets everything the previous person has seen
export const setUser = async (queryClient, user) => {
    // Opening the site goes to the app instead of the front page
    if (user) localStorage.setItem("signedIn", "yes");
    if (user === false) localStorage.removeItem("signedIn");

    await queryClient.cancelQueries();
    queryClient.setQueryData(key, user);
    queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== key[0] });
};

export const useSignOut = (onError) => {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async () => {
            await request("/auth/logout", { method: "POST" }).catch((error) => {
                if (error.status !== 401) throw error;
            });
            await setUser(queryClient, false);
        },
        networkMode: "always",
        onError
    });
};
