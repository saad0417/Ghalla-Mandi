import {Router} from "express";
import {
        createCustomer, 
        getAllCustomers, 
        getCustomerById, 
        searchCustomer, 
        toggleCustomerActivation, 
        updateCnicImages, 
        updateCustomer,
        updateSecurityCheckImage} from '../controllers/customer.controller.js'
import {checkPermission} from '../middlewares/auth.middleware.js'
import { uploadLimiter } from "../middlewares/rateLimit.middleware.js";
import { removeTempFiles, upload } from "../middlewares/multer.middleware.js";

const router = Router();

router.route("/create-customer")
    .post(
        checkPermission("CUSTOMER_MANAGE"),
        uploadLimiter,
        upload.fields([
            { name: "cnicFrontImage", maxCount: 1 },
            { name: "cnicBackImage", maxCount: 1 },
            { name: "securityChequeImage", maxCount: 1 }
        ]),
        removeTempFiles,
        createCustomer
    );

    router.route("/getCustomerById/:customerId").get(checkPermission("CUSTOMER_VIEW"), getCustomerById)
    router.route("/getAllCustomers").get(checkPermission("CUSTOMER_VIEW"), getAllCustomers)
    router.route("/update-customer/:customerId/:checkId").patch(checkPermission("CUSTOMER_MANAGE"), updateCustomer)
    
    router.route("/toggle-customer-activation/:customerId").patch(checkPermission("CUSTOMER_MANAGE"), toggleCustomerActivation)
    
    router.route("/update-cnic-images/:customerId").patch(
        checkPermission("CUSTOMER_MANAGE"),
        uploadLimiter,
        upload.fields([
            { name: "cnicFrontImage", maxCount: 1 },
            { name: "cnicBackImage", maxCount: 1 },
        ]),
        removeTempFiles,
        updateCnicImages)

    router.route("/update-security-cheque-image/:customerId/:checkId").patch(
        checkPermission("CUSTOMER_MANAGE"),
        uploadLimiter,
        upload.fields([
            { name: "securityChequeImage", maxCount: 1 }
        ]),
        removeTempFiles,
        updateSecurityCheckImage)


    router.route("/search-customers").get(checkPermission("CUSTOMER_VIEW"), searchCustomer)

export default router;