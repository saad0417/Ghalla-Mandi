// Logs one line per request. The query string is left out because it can hold a customer's CNIC or phone.
export const requestLogger = (req, res, next) => {

    const start = Date.now();
    const path = req.originalUrl.split("?")[0];

    res.on("finish", () => {
        console.log(
            new Date().toISOString(),
            req.method,
            path,
            res.statusCode,
            `${Date.now() - start}ms`,
            `user=${req.user?._id ?? "-"}`,
            `ip=${req.ip}` // must be the visitor's own address, or TRUST_PROXY is wrong
        );
    });

    next();
};
