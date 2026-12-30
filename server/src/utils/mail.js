// Emails go out from one Gmail address. MAIL_PASSWORD is an "app password" of that Google account.
export const mail = {
    isReady: () => Boolean(process.env.MAIL_USER && process.env.MAIL_PASSWORD),

    send: async (message) => {
        const { createTransport } = await import("nodemailer");

        await createTransport({
            service: "gmail",
            auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD }
        }).sendMail({ from: `Ghalla Mandi <${process.env.MAIL_USER}>`, ...message });
    }
};
