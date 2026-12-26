import { Router } from "express";
import { getAllJournalEntries,
         getJournalEntryById } from "../controllers/journalEntry.controller.js";
import {checkPermission} from '../middlewares/auth.middleware.js'

const router = Router()

router.route("/get-all-journal-entries").get(checkPermission("JOURNAL_VIEW"), getAllJournalEntries)
router.route("/get-journal-entry-by-id/:entryId").get(checkPermission("JOURNAL_VIEW"), getJournalEntryById)

export default router
