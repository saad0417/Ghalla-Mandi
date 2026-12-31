// Emails go out from one Gmail address. MAIL_PASSWORD is an "app password" of that Google account.
export const mail = {
    isReady: () => Boolean(process.env.MAIL_USER && process.env.MAIL_PASSWORD),

    send: async (message) => {
        const { createTransport } = await import("nodemailer");

        await createTransport({
            service: "gmail",
            connectionTimeout: 10 * 1000, // some hosting blocks email, so do not wait for minutes
            auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASSWORD }
        }).sendMail({ from: `Ghalla Mandi <${process.env.MAIL_USER}>`, ...message });
    }
};
