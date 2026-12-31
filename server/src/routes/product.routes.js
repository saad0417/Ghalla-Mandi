import Router from "express"
import {checkPermission} from "../middlewares/auth.middleware.js"
import { createProduct,
         deactivateProduct, 
         deleteProduct, 
         getAllProducts, 
         getProductById, 
         setStock,
         updateProduct } from "../controllers/product.controller.js"


const router = Router()

router.route("/create-product").post(checkPermission("PRODUCT_MANAGE"), createProduct)
router.route("/").get(getAllProducts)
router.route("/getProductById/:productId").get(getProductById)
router.route("/update-product/:productId").patch(checkPermission("PRODUCT_MANAGE"), updateProduct)
router.route("/set-stock/:productId").patch(setStock)
router.route("/deactivate-product/:productId").patch(checkPermission("PRODUCT_MANAGE"), deactivateProduct)
router.route("/delete-product/:productId").delete(checkPermission("PRODUCT_MANAGE"), deleteProduct)


export default router