import {asyncHandler} from '../utils/asyncHandler.js'
import {ApiError} from '../utils/ApiError.js'
import { ApiResponse } from '../utils/ApiResponse.js'
import {User} from '../models/user.model.js'
import bcrypt from "bcrypt";
import { createHash, randomBytes } from "node:crypto";
import { isValidObjectId } from 'mongoose';
import {Account} from '../models/account.model.js'
import {Customer} from '../models/customer.model.js'
import {InventoryMovement} from '../models/inventoryMovement.model.js'
import {JournalEntry} from '../models/journalEntry.model.js'
import {LedgerEntry} from '../models/LedgerEntry.model.js'
import {Loan} from '../models/loan.model.js'
import {Payment} from '../models/payment.model.js'
import {clearAuthCookies, createSession, renewSession, setAuthCookies} from '../utils/session.js'
import {mail} from '../utils/mail.js'
import {getPageAndLimit, isText} from '../utils/validate.js'

const checkPassword = (password) => {
    if(typeof password !== "string" || password.trim().length < 8)
    {
        throw new ApiError(400, "Password must be at least 8 characters!")
    }

    // bcrypt ignores everything after 72 bytes
    if(Buffer.byteLength(password) > 72) throw new ApiError(400, "Password is too long!")
}

// Stops staff from giving themselves or others more access than they have
const checkGrant = (admin, role, permissions = [], alreadyGiven = []) => {

    if(admin.role === "SUPER_ADMIN") return

    if(role === "SUPER_ADMIN") throw new ApiError(403, "Only a SUPER_ADMIN can do this!")

    if(permissions.some(permission => !admin.permissions.includes(permission) && !alreadyGiven.includes(permission)))
    {
        throw new ApiError(403, "You can only give permissions that you have!")
    }
}

const findUserToManage = async (userId, admin) => {

    if(!isValidObjectId(userId)) throw new ApiError(400, "Invalid User Id!")

    const user = await User.findById(userId)

    if(!user) throw new ApiError(404, "User not found!")

    if(user.role === "SUPER_ADMIN" && admin.role !== "SUPER_ADMIN")
    {
        throw new ApiError(403, "Only a SUPER_ADMIN can do this!")
    }

    return user
}

const checkNotSelf = (user, admin) => {
    if(user._id.equals(admin._id)) throw new ApiError(400, "You cannot do this to your own account!")
}

// Compared when the email does not exist, so a wrong email takes as long as a wrong password
const UNKNOWN_USER_HASH = bcrypt.hashSync(crypto.randomUUID(), 10)

const registerUser = asyncHandler(async (req, res) => {
    // 1. get details from Frontend
    // 2. validation - email, password more (must not be empty)
    // 3. check if user already exists: username, email
    // 4. create user object - create entry in db
    // 5. remove password and refresh token field from response
    // 6. check for user creation
    // 7. return responese

    const {name, email, password, phone, role, permissions} = req.body

   if(![name, email, password, role].every(isText))
    {
        throw new ApiError(400, "Required fields are missing!");
    }

    checkPassword(password)

    if(permissions !== undefined && !Array.isArray(permissions))
    {
        throw new ApiError(400, "Permissions must be an array!")
    }

    checkGrant(req.user, role, permissions)

    const existedUser = await User.exists({email})

    if(existedUser)
    {
        throw new ApiError(400, "User with this email already exists!")
    }

   const userData = {
        name,
        email,
        password,
        role,
        createdBy: req.user._id
    };

    if(isText(phone)) userData.phone = phone.trim()
    // permissions is an array so we can trim it.
    if(permissions) userData.permissions = permissions


    const user = await User.create(userData)

    return res
    .status(201)
    .json(
        new ApiResponse(
            201,
            user,
            "User Regitered Sucessfully!"
        )
    )
})

const loginUser = asyncHandler(async (req, res) => {

    // 1. req body --> data
    // 2. username or email (check empty)
    // 3. find user
    // 4. password (if exists)
    // 5. generate access and refresh token
    // 6. send them in secure cookies

    const {email, password} = req.body

    if(!isText(email) || !isText(password))
    {
        throw new ApiError(400, "Email & Password is required!")
    }

    const user = await User.findOne({email})

    // Same message and same time for both, so nobody can find out which emails have an account
    const isCorrect = await bcrypt.compare(password, user?.password || UNKNOWN_USER_HASH)

    if(!user || !isCorrect)
    {
        throw new ApiError(401, "Email or password is incorrect!")
    }

    if(!user.isActive)
    {
        throw new ApiError(403, "This account is deactivated!")
    }

    const {user: loggedInUser, ...tokens} = await createSession(user._id)

    return setAuthCookies(res, tokens)
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                user: loggedInUser
            },
            "User LoggedIn Sucessfully!"
        )
    )
})

const logoutUser = asyncHandler(async (req, res) => {

    await User.updateOne({_id: req.user._id}, {$pull: {sessions: {_id: req.sessionId}}})

    return clearAuthCookies(res)
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "User Logged Out Sucessfully!"
        )
    )
})

const refreshAccessToken = asyncHandler(async (req, res) => {
    
    const incomingRefreshToken = req.cookies?.refreshToken || req.body.refreshToken

    if(!isText(incomingRefreshToken))
    {
        throw new ApiError(401, "Unauthorized Request!")
    }

    const tokens = await renewSession(incomingRefreshToken)

    return setAuthCookies(res, tokens)
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Access Token Refreshed Sucessfully!"
        )
    )
})

const changeCurrentPassword = asyncHandler(async (req, res) => {
    
    const {oldPassword, newPassword} = req.body

    if(!isText(oldPassword) || !isText(newPassword))
    {
        throw new ApiError(400, "Please fill all the detils!")
    }

    checkPassword(newPassword)

    const user = await User.findById(req.user._id).select("+sessions")

    if (!user) 
    {
        throw new ApiError(404, "User not found!");
    }

    const isPasswordCorrect = await user.isPasswordCorrect(oldPassword)

    if(!isPasswordCorrect)
    {
        throw new ApiError(400, "Wrong Old Password!")
    }

    user.password = newPassword
    // Logs out all other devices
    user.sessions = user.sessions.filter(({_id}) => _id.equals(req.sessionId))
    await user.save()

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Passowrd Changed Sucessfully!"
        )
    )
})

const getCurrentUser = asyncHandler(async (req, res) => {

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            req.user,
            "Current user fetched sucessfully!"
        )
    )
})

const updateAccountDetails = asyncHandler(async (req, res) => {

    const {userId} = req.params

    const findUser = await findUserToManage(userId, req.user)

    const {name, email, phone, role, permissions, isActive} = req.body

    if(isActive !== undefined && typeof isActive !== "boolean")
    {
        throw new ApiError(400, "isActive must be true or false!")
    }

    const updatedUser = {}

    if(isText(name)) updatedUser.name = name.trim()
    if(isText(email)) updatedUser.email = email.trim()
    if(isText(phone)) updatedUser.phone = phone.trim()
    if(role !== undefined) updatedUser.role = role
    if(isActive !== undefined) updatedUser.isActive = isActive
    if(isActive === false) updatedUser.sessions = []
    
    if (permissions !== undefined) 
    {
        if (!Array.isArray(permissions)) 
        {
            throw new ApiError(400, "Permissions must be an array!");
        }

        updatedUser.permissions = [...new Set(permissions)];
    }

    // Nobody can lock himself out or change his own role
    if((role !== undefined && role !== findUser.role) || isActive === false) checkNotSelf(findUser, req.user)

    checkGrant(req.user, role, updatedUser.permissions, findUser.permissions)

    const user = await User.findByIdAndUpdate(
        userId,
        {
            $set: updatedUser
        },
        {returnDocument: "after", runValidators: true}
    ).select("-password")

    if(!user)
    {
        throw new ApiError(500, "Internal server error while updating user details!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            user,
            "User details updated sucessfully!"
        )
    )
})

const deactivateUser = asyncHandler(async (req, res) => {

    const user = await findUserToManage(req.params.userId, req.user)
    checkNotSelf(user, req.user)

    await User.updateOne({_id: user._id}, {$set: {isActive: false, sessions: []}})

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "User Deactivated Sucessfully!"
        )
    )
})

const reactivateUser = asyncHandler(async (req, res) => {

    const user = await findUserToManage(req.params.userId, req.user)

    await User.updateOne({_id: user._id}, {$set: {isActive: true}})

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "User Reactivated Sucessfully!"
        )
    )
})

const deleteUser = asyncHandler(async (req, res) => {

    const user = await findUserToManage(req.params.userId, req.user)
    checkNotSelf(user, req.user)

    // Old records must keep showing who made them
    const models = [Account, Customer, InventoryMovement, JournalEntry, LedgerEntry, Loan, Payment]
    const used = await Promise.all(models.map(model => model.exists({$or: [{createdBy: user._id}, {updatedBy: user._id}]})))

    if(used.some(Boolean))
    {
        throw new ApiError(409, "This user has records in the system, deactivate him instead!")
    }

    await User.deleteOne({_id: user._id})

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "User Deleted Sucessfully!"
        )
    )
})

const getAllUsers = asyncHandler(async (req, res) => {

    const {page, limit, skip} = getPageAndLimit(req.query)

    const [totalUsers, users] = await Promise.all([
        User.countDocuments(),
        User.find()
            .sort({createdAt: -1, _id: -1})
            .skip(skip)
            .limit(limit)
            .select("-password")
    ])

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                users,
                pagination: {
                    currentPage: page,
                    totalPages: Math.ceil(totalUsers / limit),
                    totalUsers,
                    limit
                }
            },
            "All Users Fetched Successfully!"
        )
    )
})

// Only a SUPER_ADMIN, because whoever sets a password can log in as that user
const resetUserPassword = asyncHandler(async (req, res) => {

    if(req.user.role !== "SUPER_ADMIN") throw new ApiError(403, "Only a SUPER_ADMIN can do this!")

    const {newPassword} = req.body

    checkPassword(newPassword)

    const user = await findUserToManage(req.params.userId, req.user)

    user.password = newPassword
    user.sessions = [] // logs the user out everywhere
    await user.save()

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Password Reset Successfully!"
        )
    )
})

const RESET_MINUTES = 30

const hashToken = (token) => createHash("sha256").update(token).digest("hex")

// Sends a link for a new password. The answer is the same for an unknown email, so nobody can find out who works here.
const forgotPassword = asyncHandler(async (req, res) => {

    const {email} = req.body

    if(!isText(email)) throw new ApiError(400, "Email is required!")

    if(!mail.isReady()) throw new ApiError(503, "Email is not set up!")

    const token = randomBytes(32).toString("hex")

    const user = await User.findOneAndUpdate(
        { email: email.trim().toLowerCase(), isActive: true },
        { $set: { resetTokenHash: hashToken(token), resetTokenExpiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000) } }
    )

    if(user)
    {
        // The part after # is never sent to a server, so the token is in no log
        const link = `${process.env.CORS_ORIGIN}/new-password#${token}`

        // Not awaited, because the wait would show that the email exists
        mail.send({
            to: user.email,
            subject: "Your new password for Ghalla Mandi",
            text: `Open this link to choose a new password. It works once, for ${RESET_MINUTES} minutes.\n\n${link}\n\nIf you did not ask for it, do nothing. Your password stays the same.\n\nنیا پاس ورڈ لگانے کے لیے اوپر والا لنک کھولیں۔ یہ ${RESET_MINUTES} منٹ تک ایک بار چلے گا۔ اگر آپ نے نہیں کہا تو کچھ نہ کریں، آپ کا پاس ورڈ وہی رہے گا۔`
        }).catch((error) => console.error("The password email was not sent:", error.message))
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "If this email has an account, a link was sent to it!"
        )
    )
})

// The new password for the link in the email
const setForgottenPassword = asyncHandler(async (req, res) => {

    const {token, newPassword} = req.body

    checkPassword(newPassword)

    const user = isText(token) && await User.findOne({
        resetTokenHash: hashToken(token),
        resetTokenExpiresAt: { $gt: new Date() },
        isActive: true
    })

    if(!user) throw new ApiError(400, "This link is used or expired!")

    user.password = newPassword
    user.sessions = [] // logs the user out everywhere
    await user.save()

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Password Reset Successfully!"
        )
    )
})

export {
    registerUser,
    loginUser, 
    logoutUser, 
    refreshAccessToken, 
    changeCurrentPassword, 
    getCurrentUser,
    updateAccountDetails,
    deactivateUser,
    reactivateUser,
    deleteUser,
    getAllUsers,
    resetUserPassword,
    forgotPassword,
    setForgottenPassword
}
