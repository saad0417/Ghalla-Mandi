import { isValidObjectId } from 'mongoose'
import { Activity } from '../models/activity.model.js'
import {ApiError} from '../utils/ApiError.js'
import {ApiResponse} from '../utils/ApiResponse.js'
import {asyncHandler} from '../utils/asyncHandler.js'
import {getPageAndLimit} from '../utils/validate.js'

// The newest first, of everyone or of one person
const getAllActivities = asyncHandler(async (req, res) => {

    const {page, limit, skip} = getPageAndLimit(req.query)
    const {user} = req.query

    if(user !== undefined && !isValidObjectId(user)) throw new ApiError(400, "Invalid User Id!")

    const filter = user ? {user} : {}

    const [totalActivities, activities] = await Promise.all([
        Activity.countDocuments(filter),
        Activity.find(filter).sort({createdAt: -1, _id: -1}).skip(skip).limit(limit).lean()
    ])

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                activities,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalActivities / limit),
                    totalActivities,
                    limit
                }
            },
            "Activities Fetched Successfully!"
        )
    )
})

export {getAllActivities}
