import mongoose, {isValidObjectId} from 'mongoose';
import {Customer} from '../models/customer.model.js';
import {Bank} from "../models/bank.model.js";
import {asyncHandler} from '../utils/asyncHandler.js';
import {ApiError} from '../utils/ApiError.js';
import {ApiResponse} from '../utils/ApiResponse.js';
import generateCode from '../utils/generateCode.js'
import {uploadAll, deleteAll, deleteImageByUrl} from '../utils/cloudinary.js'
import {getPageAndLimit, isText} from '../utils/validate.js'

// Form-data sends arrays and objects as JSON text
const parseField = (value, field) => {
    try
    {
        return JSON.parse(value || "null")
    }
    catch
    {
        throw new ApiError(400, `${field} is not valid JSON!`)
    }
}

const isNumberText = (value) => isText(value) && Number.isFinite(Number(value))
const isDateText = (value) => isText(value) && !isNaN(Date.parse(value))
const arePhoneNumbers = (value) => Array.isArray(value) && value.length > 0 && value.every(isText)

// Lists do not need the private images
const withoutImages = "-cnicFrontImage -cnicBackImage -securityChecks"

const createCustomer = asyncHandler(async (req, res) => {

    const {name, fatherName, cnicNumber, address, customerType, isEmployee, openingBalanceDate} = req.body

    const securityChecks = parseField(req.body.securityChecks, "securityChecks")
    const guarantor = parseField(req.body.guarantor, "guarantor")
    const phoneNumbers = parseField(req.body.phoneNumbers, "phoneNumbers")

    if(![name, cnicNumber, address, customerType].every(isText))
    {
        throw new ApiError(400, "Required fields are missing!")
    }

    if(!arePhoneNumbers(phoneNumbers))
    {
        throw new ApiError(400, "Phone numbers must be an array(or is empty)!")
    }

    if(!guarantor || typeof guarantor !== "object" || !isText(guarantor.customer) || !isValidObjectId(guarantor.customer))
    {
        throw new ApiError(400, "Guarantor customer ID is invalid!")
    }

    if(!isNumberText(req.body.openingBalance) || !isNumberText(req.body.creditLimit))
    {
        throw new ApiError(400, "Opening balance and credit limit must be valid numbers!")
    }

    const openingBalance = Number(req.body.openingBalance)
    const creditLimit = Number(req.body.creditLimit)

    if(Math.round(openingBalance * 100) / 100 !== openingBalance || creditLimit < 0)
    {
        throw new ApiError(400, "Opening balance can have two decimal places and credit limit cannot be negative!")
    }

    if(!isDateText(openingBalanceDate))
    {
        throw new ApiError(400, "Valid opening balance date is required!")
    }

    if(!Array.isArray(securityChecks) || securityChecks.length === 0)
    {
        throw new ApiError(400, "Security check must be an array(or is empty)!")
    }

    for(const check of securityChecks)
    {
        if(!check || !isText(check.chequeNumber) || !isText(check.accountHolderName) || !isText(check.status))
        {
            throw new ApiError(400, "Cheque number, account holder name and status are required!")
        }

        if(!isText(check.bank) || !isValidObjectId(check.bank))
        {
            throw new ApiError(400, "Bank Id is missing or not a valid Bank Id!")
        }

        if(!Number.isFinite(check.amount) || check.amount <= 0)
        {
            throw new ApiError(400, "Cheque amount is missing or is not valid!")
        }

        if(!isDateText(check.chequeDate))
        {
            throw new ApiError(400, "Cheque date is missing or is invalid!")
        }
    }

    const cnicFront = req.files?.cnicFrontImage?.[0]?.path
    const cnicBack = req.files?.cnicBackImage?.[0]?.path
    const cheque = req.files?.securityChequeImage?.[0]?.path

    if(!cnicFront) throw new ApiError(400, "Cnic Front Image is required!")
    if(!cnicBack) throw new ApiError(400, "Cnic Back Image is required!")

    const customer = new Customer({
        customerCode: "pending",
        name,
        fatherName,
        // Only these fields, the image link must come from our own upload
        securityChecks: securityChecks.map(({chequeNumber, bank, accountHolderName, amount, chequeDate, status, notes}) =>
            ({chequeNumber, bank, accountHolderName, amount, chequeDate, status, notes})),
        guarantor: {customer: guarantor.customer, relation: guarantor.relation},
        cnicNumber,
        cnicFrontImage: "pending",
        cnicBackImage: "pending",
        phoneNumbers,
        address,
        customerType,
        isEmployee,
        openingBalance,
        openingBalanceDate,
        currentBalance: openingBalance,
        creditLimit,
        createdBy: req.user._id,
        updatedBy: req.user._id
    })

    // Everything is checked before the slow image upload
    await customer.validate()

    const bankIds = [...new Set(securityChecks.map(({bank}) => bank.toLowerCase()))]

    const [sameCnic, guarantorExists, anyCustomer, banks] = await Promise.all([
        Customer.exists({cnicNumber: customer.cnicNumber}),
        Customer.exists({_id: guarantor.customer}),
        Customer.exists({}),
        Bank.countDocuments({_id: {$in: bankIds}})
    ])

    if(sameCnic) throw new ApiError(409, "A customer with this CNIC already exists!")
    // The very first customer has nobody who can be the guarantor
    if(!guarantorExists && anyCustomer) throw new ApiError(404, "Guarantor customer not found!")
    if(banks !== bankIds.length) throw new ApiError(404, "No Bank Found!")

    const images = await uploadAll([
        {path: cnicFront, folder: "Cnic Images"},
        {path: cnicBack, folder: "Cnic Images"},
        ...(cheque ? [{path: cheque, folder: "security cheque images"}] : [])
    ])

    customer.cnicFrontImage = images[0].secure_url
    customer.cnicBackImage = images[1].secure_url
    if(cheque) customer.securityChecks[0].securityChequeImage = images[2].secure_url

    try
    {
        await mongoose.connection.transaction(async (session) => {
            customer.customerCode = await generateCode("customer", "CUST", session)
            await customer.save({session})
        })
    }
    catch (error)
    {
        await deleteAll(images)
        throw error
    }

    return res
    .status(201)
    .json(
        new ApiResponse(
            201,
            customer,
            "Customer created sucessfully!"
        )
    )
})

const getCustomerById = asyncHandler(async (req, res) => {
    
    const {customerId} = req.params

    if(!customerId.trim())
    {
        throw new ApiError(400, "Customer Id is missing!")
    }

    if(!isValidObjectId(customerId))
    {
        throw new ApiError(400, "Invalid Customer Id!")
    }

    const customer = await Customer.findById(customerId)

    if(!customer)
    {
        throw new ApiError(404, "Customer not found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            customer,
            "Customer details fetched sucessfully!"
        )
    )
})

const getAllCustomers = asyncHandler(async (req, res) => {

    const {customerType, isActive} = req.query
    const {page, limit, skip} = getPageAndLimit(req.query)

    const filter = {}

    if(customerType) filter.customerType = customerType
    if(isActive) filter.isActive = isActive

    const [totalCustomers, allCustomers] = await Promise.all([
        Customer.countDocuments(filter),
        Customer.find(filter)
            .sort({createdAt: -1, _id: -1})
            .skip(skip)
            .limit(limit)
            .select(withoutImages)
            .lean()
    ])

    const totalPages = Math.ceil(totalCustomers / limit)

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                customers: allCustomers,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalCustomers,
                    limit
                }
            },
            "All Customers Fetched Successfully!"
        )
    )
})

const updateCustomer = asyncHandler(async (req, res) => {

    const {name, fatherName, securityChecks, guarantor, cnicNumber, phoneNumbers, address, customerType, creditLimit} = req.body

    const {customerId} = req.params

    if(!customerId?.trim())
    {
        throw new ApiError(400, "Customer Id is missing!")
    }

    if(!isValidObjectId(customerId))
    {
        throw new ApiError(400, "Invalid Customer Id!")
    }

    const existingCheck = await Customer.findById(customerId);

    if (!existingCheck) 
    {
        throw new ApiError(404, "Customer not found!");
    }

    const updateCustomer = {}

    if(name !== undefined) updateCustomer.name = name;
    if(fatherName !== undefined) updateCustomer.fatherName = fatherName;
    if(cnicNumber !== undefined) updateCustomer.cnicNumber = cnicNumber;
    if (phoneNumbers !== undefined) 
    {
        if (!arePhoneNumbers(phoneNumbers)) 
        {
            throw new ApiError(400, "Invalid phone numbers!");
        }

        updateCustomer.phoneNumbers = phoneNumbers;
    }
    if(address !== undefined) updateCustomer.address = address;
    if(customerType !== undefined) updateCustomer.customerType = customerType;

    if (creditLimit !== undefined) 
    {
        const value = Number(creditLimit);

        if (!Number.isFinite(value) || value < 0) {
            throw new ApiError(400, "Invalid credit limit!");
        }

        updateCustomer.creditLimit = value;
    }

    if (guarantor !== undefined) 
    {
        if ( !guarantor || typeof guarantor !== "object" || Array.isArray(guarantor) || !isValidObjectId(guarantor.customer))
        {
            throw new ApiError(400, "Invalid Guarantor Details!");
        }

        if (guarantor.customer === customerId) 
        {
            throw new ApiError(400, "Customer cannot be their own guarantor!");
        }

        const existingGuarantor = await Customer.exists({_id: guarantor.customer});

        if (!existingGuarantor)
        {
            throw new ApiError(404, "Guarantor customer not found!");
        }

        updateCustomer.guarantor = {
            customer: guarantor.customer,
            relation: guarantor.relation ?? existingCheck.guarantor?.relation
        };
    }

    if(securityChecks !== undefined)
    {
        if(!Array.isArray(securityChecks))
        {
            throw new ApiError(400, "Security check must be an array!")
        }
        
        for(const check of securityChecks)
        {
            if (!check || typeof check !== "object" || Array.isArray(check)) 
                {
                    throw new ApiError(400, "Invalid security check details!");
                }

            if (!isValidObjectId(check._id)) 
            {
                throw new ApiError(400, "Invalid Security Check Id!");
            }

            const cheque = existingCheck.securityChecks.id(check._id);

            if (!cheque) 
            {
                throw new ApiError(404, "Security Check not found!");
            }

            if(check.chequeNumber !== undefined)
            {
                if(!isText(check.chequeNumber))
                {
                    throw new ApiError(400, "Invalid Cheque Number!")
                }

                cheque.chequeNumber = check.chequeNumber
            }

            if(check.bank !== undefined)
            {
                if(!isText(check.bank) || !isValidObjectId(check.bank))
                {
                    throw new ApiError(400, "Invalid bank id")
                }
                const existingBank = await Bank.exists({_id: check.bank})
                
                if(!existingBank)
                {
                    throw new ApiError(404, "No Bank Found!")
                }

                cheque.bank = check.bank
            }

            if(check.accountHolderName !== undefined)
            {
                if(typeof check.accountHolderName !== "string" || !check.accountHolderName?.trim())
                {
                    throw new ApiError(400, "Account Holder Name is missing or not a string!")
                }

                cheque.accountHolderName = check.accountHolderName
            }

            if (check.amount !== undefined) 
            {
                if (typeof check.amount !== "number" || !Number.isFinite(check.amount) || check.amount <= 0) 
                {
                    throw new ApiError(400, "Invalid cheque amount!");
                }

                cheque.amount = check.amount;
            }

            if(check.chequeDate !==  undefined)
            {
                if(typeof check.chequeDate !== "string" || !check?.chequeDate.trim() || isNaN(Date.parse(check.chequeDate)))
                {
                    throw new ApiError(400, "Cheque date is missing or is invalid!")
                }

                cheque.chequeDate = check.chequeDate
            }

            if(check.status !== undefined)
            {
                if(typeof check.status !== "string" || !check.status?.trim())
                {
                    throw new ApiError(400, "Cheque Status is missing or not a string!")
                }

                cheque.status = check.status
            }
        }
    }

    Object.assign(existingCheck, updateCustomer);

    existingCheck.updatedBy = req.user._id;
    // console.log("Received:", req.body.guarantor);

    // console.log("Before save:", existingCheck.guarantor);

    await existingCheck.save();

    // console.log("After save:", existingCheck.guarantor);

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            existingCheck,
            "Customer Details Updated Sucessfully!"
        )
    )
})

const updateCnicImages = asyncHandler(async (req, res) => {
    const {customerId} = req.params

    if(!customerId.trim())
    {
        throw new ApiError(400, "Customer Id is missing!")
    }

    if(!isValidObjectId(customerId))
    {
        throw new ApiError(400, "Invalid Customer Id!")
    } 

    const cnicFrontLocalPath = req.files?.cnicFrontImage?.[0]?.path;

    if(!cnicFrontLocalPath)
    {
        throw new ApiError(400, "Cnic Front Image is Missing!")
    }

    const cnicBackLocalPath = req.files?.cnicBackImage?.[0]?.path;

    if(!cnicBackLocalPath)
    {
        throw new ApiError(400, "Cnic Back Image is Missing!")
    }

    const customer = await Customer.findById(customerId)

    if(!customer)
    {
        throw new ApiError(404, "Customer not found!")
    }

    const images = await uploadAll([
        {path: cnicFrontLocalPath, folder: "Cnic Images"},
        {path: cnicBackLocalPath, folder: "Cnic Images"}
    ])

    const {cnicFrontImage: oldFrontImage, cnicBackImage: oldBackImage} = customer

    customer.cnicFrontImage = images[0].secure_url
    customer.cnicBackImage = images[1].secure_url
    customer.updatedBy = req.user._id

    try
    {
        await customer.save()
    }
    catch (error)
    {
        await deleteAll(images)
        throw error
    }

    // Delete old images after the new ones are saved
    await Promise.all([deleteImageByUrl(oldFrontImage), deleteImageByUrl(oldBackImage)])

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            customer,
            "Cnic images updated successfully!"
        )
    )
})

const updateSecurityCheckImage = asyncHandler(async (req, res) => {

    const { customerId, checkId } = req.params;

    if (!customerId?.trim()) {
        throw new ApiError(400, "Customer Id is missing!");
    }

    if (!isValidObjectId(customerId)) {
        throw new ApiError(400, "Invalid Customer Id!");
    }

    if (!checkId?.trim()) {
        throw new ApiError(400, "Security Check Id is missing!");
    }

    if (!isValidObjectId(checkId)) {
        throw new ApiError(400, "Invalid Security Check Id!");
    }

    const securityChequeImageLocalPath = req.files?.securityChequeImage?.[0]?.path;

    if (!securityChequeImageLocalPath) {
        throw new ApiError(400, "Security Cheque Image is Missing!");
    }

    const customer = await Customer.findById(customerId);

    if (!customer) {
        throw new ApiError(404, "Customer not found!");
    }

    const securityCheck = customer.securityChecks.id(checkId);

    if (!securityCheck) {
        throw new ApiError(404, "Security Check not found!");
    }

    const oldImageUrl = securityCheck.securityChequeImage;

    // Upload new image
    const [newSecurityChequeImage] = await uploadAll([{path: securityChequeImageLocalPath, folder: "security cheque images"}]);

    // Update specific security check
    securityCheck.securityChequeImage = newSecurityChequeImage.secure_url;

    customer.updatedBy = req.user._id;

    try {
        await customer.save();
    } catch (error) {
        // Delete newly uploaded image if database update fails
        await deleteAll([newSecurityChequeImage]);
        throw error;
    }

    // Delete old image after successful database update
    await deleteImageByUrl(oldImageUrl);

    return res
        .status(200)
        .json(
            new ApiResponse(
                200,
                customer,
                "Security cheque image updated successfully!"
            )
        );

});

const toggleCustomerActivation = asyncHandler(async (req, res) => {

    const {customerId} = req.params

    if(!customerId.trim())
    {
        throw new ApiError(400, "Customer Id is missing!")
    }

    if(!isValidObjectId(customerId))
    {
        throw new ApiError(400, "Invalid Customer Id!")
    }

    const customer = await Customer.findById(customerId);

    if (!customer) {
        throw new ApiError(404, "Customer not found!");
    }

    const toggle = await Customer.findByIdAndUpdate(
        customerId,
        {
            $set: {
                isActive: !customer.isActive,
                updatedBy: req.user._id
            }
        },
        { returnDocument: "after" }
    );

    if(!toggle)
    {
        throw new ApiError(404, "Customer not found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            toggle,
            `Customer ${toggle.isActive ? "Activated" : "Deactivated"} Sucessfully!`
        )
    )
    
})

const searchCustomer = asyncHandler(async (req, res) => {

    // Special characters are escaped, so they are searched as normal text
    const search = String(req.query.search ?? "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const normalizedSearch = search?.replace(/-/g, "");

    const { page, limit, skip } = getPageAndLimit(req.query);

    const filter = search
    ? {
        $or: [
            { name: { $regex: search, $options: "i" } },
            { phoneNumbers: { $regex: normalizedSearch, $options: "i" } },
            {
                $expr: {
                    $regexMatch: {
                        input: {
                            $replaceAll: {
                                input: "$cnicNumber",
                                find: "-",
                                replacement: ""
                            }
                        },
                        regex: normalizedSearch,
                        options: "i"
                    }
                }
            },
            {
                $expr: {
                    $regexMatch: {
                        input: {
                            $replaceAll: {
                                input: { $ifNull: ["$customerCode", ""] },
                                find: "-",
                                replacement: ""
                            }
                        },
                        regex: normalizedSearch,
                        options: "i"
                    }
                }
            }
        ]
    }
    : {};

    const [totalCustomers, customers] = await Promise.all([
        Customer.countDocuments(filter),
        Customer.find(filter)
            .sort({ name: 1, _id: 1 })
            .skip(skip)
            .limit(limit)
            .select(withoutImages)
            .lean()
    ]);

    if (!customers.length) {
        throw new ApiError(404, "No Customer Found!");
    }

    const totalPages = Math.ceil(totalCustomers / limit);

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                customers,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalCustomers,
                    limit
                }
            },
            "Customers Fetched Successfully!"
        )
    );
});



export {
    createCustomer, 
    getCustomerById, 
    getAllCustomers, 
    updateCustomer, 
    toggleCustomerActivation, 
    updateCnicImages, 
    updateSecurityCheckImage,
    searchCustomer}