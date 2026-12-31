import { useEffect } from "react";
import { createBrowserRouter, redirect, RouterProvider } from "react-router";
import { Toaster } from "sonner";
import { AppLayout } from "./components/AppLayout.jsx";
import { Drift } from "./components/Drift.jsx";
import { Sign } from "./components/Sign.jsx";
import { useLanguage } from "./i18n/useLanguage.js";
import { Broken } from "./pages/Broken.jsx";
import Front from "./pages/Front.jsx";
import { More } from "./pages/More.jsx";
import { NotFound } from "./pages/NotFound.jsx";

// Each page is its own file. "needs" is the permission, "isForm" hides the phone menu, because the save button is there.
const pages = [
    ["today", () => import("./pages/Today.jsx")],
    ["receipts", () => import("./pages/Receipts.jsx")],
    ["receipts/new", () => import("./pages/ReceiptForm.jsx"), { needs: "MOVEMENT_MANAGE", isForm: true, isWide: true }],
    ["receipts/:id", () => import("./pages/Receipt.jsx")],
    ["receipts/:id/edit", () => import("./pages/ReceiptForm.jsx"), { needs: "MOVEMENT_MANAGE", isForm: true, isWide: true }],
    ["receipts/:id/pay-with-grain", () => import("./pages/GrainPay.jsx"), { needs: "PAYMENT_MANAGE", isForm: true, isWide: true }],
    ["payments", () => import("./pages/Payments.jsx")],
    ["payments/new", () => import("./pages/PaymentForm.jsx"), { needs: "PAYMENT_MANAGE", isForm: true, isWide: true }],
    ["payments/:id", () => import("./pages/Payment.jsx")],
    ["customers", () => import("./pages/Customers.jsx")],
    ["customers/new", () => import("./pages/CustomerForm.jsx"), { needs: "CUSTOMER_MANAGE", isForm: true }],
    ["customers/:id", () => import("./pages/Customer.jsx")],
    ["customers/:id/edit", () => import("./pages/CustomerForm.jsx"), { needs: "CUSTOMER_MANAGE", isForm: true }],
    ["loans", () => import("./pages/Loans.jsx")],
    ["loans/new", () => import("./pages/LoanForm.jsx"), { needs: "LOAN_MANAGE", isForm: true, isWide: true }],
    ["loans/:id", () => import("./pages/Loan.jsx")],
    ["loans/:id/settle", () => import("./pages/LoanSettle.jsx"), { needs: "LOAN_MANAGE", isForm: true, isWide: true }],
    ["stock", () => import("./pages/Stock.jsx")],
    ["reports", () => import("./pages/Reports.jsx")],
    ["books", () => import("./pages/Books.jsx")],
    ["books/:id", () => import("./pages/Account.jsx"), { needs: "ACCOUNT_VIEW" }],
    ["settings", () => import("./pages/Settings.jsx")],
    ["settings/activity", () => import("./pages/Activity.jsx"), { needs: "ACTIVITY_VIEW" }],
    ["settings/team/new", () => import("./pages/PersonForm.jsx"), { needs: "USER_MANAGE", isForm: true }],
    ["settings/team/:id", () => import("./pages/PersonForm.jsx"), { needs: "USER_MANAGE", isForm: true }]
];

const show = (load) => async () => ({ Component: (await load()).default });

const router = createBrowserRouter([{
    errorElement: <Broken />,
    hydrateFallbackElement: <><div className="page-bar" /><div className="top-bar h-14 computer:h-15" /></>,
    children: [
        {
            path: "/",
            // Someone who uses the app goes straight to it
            loader: () => (localStorage.getItem("signedIn") ? redirect("/today") : null),
            element: <Front />
        },
        { path: "/sign-in", lazy: show(() => import("./pages/SignIn.jsx")) },
        { path: "/forgot-password", lazy: show(() => import("./pages/ForgotPassword.jsx")) },
        { path: "/new-password", lazy: show(() => import("./pages/ResetPassword.jsx")) },
        {
            element: <AppLayout />,
            children: [
                ...pages.map(([path, load, handle]) => ({ path, handle, lazy: show(load) })),
                { path: "more", element: <More /> },
                { path: "*", element: <NotFound /> }
            ]
        }
    ]
}]);

export function App() {
    const { direction } = useLanguage();

    // Fetches the other pages when the phone has nothing else to do, so they open at once
    useEffect(() => {
        if (!localStorage.getItem("signedIn")) return;

        const timer = setTimeout(async () => {
            for (const [, load] of pages) await load().catch(() => {});
        }, 4000);
        return () => clearTimeout(timer);
    }, []);

    return (
        <>
            <Drift className="fixed -z-10 text-blue/20" />
            <RouterProvider router={router} />
            <Toaster
                dir={direction}
                position="bottom-center"
                // Above the menu and the buttons of a phone
                offset="1.75rem"
                mobileOffset={{ bottom: "9.5rem" }}
                icons={{ success: <Sign />, error: <Sign isProblem /> }}
                toastOptions={{
                    classNames: {
                        toast: "glass-dark! rounded-panel! gap-3! p-3! pe-5! font-sans!",
                        icon: "m-0! size-9!",
                        title: "text-body! leading-snug! font-semibold!",
                        description: "text-small! leading-snug! text-white/85!"
                    }
                }}
            />
        </>
    );
}
