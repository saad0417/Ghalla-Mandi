import {Router} from 'express'
import {checkPermission} from '../middlewares/auth.middleware.js'
import {createBank,
        deactivateBank, 
        deleteBank, 
        getAllBanks, 
        getBankbyId, 
        updateBank } from '../controllers/bank.controller.js'

const router = Router()

router.route("/create-bank").post(checkPermission("BANK_MANAGE"), createBank)
router.route("/get-all-banks").get(getAllBanks)
router.route("/getBankById/:bankId").get(getBankbyId)
router.route("/update-bank/:bankId").patch(checkPermission("BANK_MANAGE"), updateBank)
router.route("/deactivate-bank/:bankId").patch(checkPermission("BANK_MANAGE"), deactivateBank)
router.route("/delete-bank/:bankId").delete(checkPermission("BANK_MANAGE"), deleteBank)


export default router
