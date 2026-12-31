import mongoose, {isValidObjectId} from 'mongoose'
import { Product } from "../models/product.model.js";
import { InventoryMovement } from '../models/inventoryMovement.model.js'
import { Loan } from '../models/loan.model.js'
import {asyncHandler} from '../utils/asyncHandler.js'
import {ApiError} from '../utils/ApiError.js'
import {ApiResponse} from '../utils/ApiResponse.js'
import {countReceipts} from '../utils/requireStock.js'
import {getPageAndLimit, isText} from '../utils/validate.js'

const createProduct = asyncHandler(async (req, res) => {

    const {productName, unitOfMeasurement, kgPerUnit} = req.body

    if(!isText(productName) || !isText(unitOfMeasurement))
    {
        throw new ApiError(400, "product name of unit of measurement is missing!")
    }

    const productDetails = {}

    productDetails.productName = productName
    productDetails.unitOfMeasurement = unitOfMeasurement
    
    if(kgPerUnit !== undefined)
    {
        productDetails.kgPerUnit = kgPerUnit
    }

    const duplicateProduct = await Product.findOne({productName, unitOfMeasurement})

    if(duplicateProduct)
    {
        throw new ApiError(409, "Product with this unit already exists!")
    }

    const product = await Product.create(productDetails)

    if(!product)
    {
        throw new ApiError(500, "Internal server error while creating product!")
    }

    return res
    .status(201)
    .json(
        new ApiResponse(
            201,
            product,
            "Product Created Sucessfully!"
        )
    )

})

const getAllProducts = asyncHandler(async (req, res) => {

    const {page, limit, skip} = getPageAndLimit(req.query)

    const [totalProducts, allProducts] = await Promise.all([
        Product.countDocuments(),
        Product.find()
            .sort({createdAt: -1, _id: -1})
            .skip(skip)
            .limit(limit)
            .lean()
    ])

    // it just tells the frontend that after totalProducts/limit there are total 10 pages so how products will fit on it according to 10 product limit per page
    const totalPages = Math.ceil(totalProducts / limit)

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {
                products: allProducts,
                pagination: {
                    currentPage: page,
                    totalPages,
                    totalProducts,
                    limit
                }
            },
            "Product details fetched sucessfully!"
        )
    )
})

const getProductById = asyncHandler(async(req, res) => {
    const { productId } = req.params
    
    if(!productId?.trim())
    {
        throw new ApiError(400, "Product Id is missing!")
    }

    if(!isValidObjectId(productId))
    {
        throw new ApiError(400, "Invalid Product Id!")
    }

    const product = await Product.findById(productId)

    if(!product)
    {
        throw new ApiError(404, "No Product Found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            product,
            "Product Fetched Sucessfully!"
        )
    )
})

const updateProduct = asyncHandler(async(req, res) => {

    const {productId} = req.params

    if(!productId?.trim())
    {
        throw new ApiError(400, "Product is is missing!")
    }

    if(!isValidObjectId(productId))
    {
        throw new ApiError(400, "Invalid Product Id!")
    }

    const {productName, unitOfMeasurement, kgPerUnit, isActive} = req.body

    // Another unit would change how much the quantity set by the owner is
    if(unitOfMeasurement !== undefined && await Product.exists({_id: productId, unitOfMeasurement: {$ne: unitOfMeasurement}, stockAdjustment: {$nin: [0, null]}}))
    {
        throw new ApiError(409, "The unit of a product with stock cannot be changed!")
    }

    const productDetails = {}

    if(productName !== undefined) productDetails.productName = productName
    if(unitOfMeasurement !== undefined) productDetails.unitOfMeasurement = unitOfMeasurement
    if(kgPerUnit !== undefined) productDetails.kgPerUnit = kgPerUnit
    if(isActive !== undefined) productDetails.isActive = isActive

    const updateProduct = await Product.findByIdAndUpdate(
        productId,
        {
            $set: productDetails
        },
        {
            new: true,
            runValidators: true
        }
    )

    if(!updateProduct)
    {
        throw new ApiError(404, "No Product Found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            updateProduct,
            "Product Upadated Sucessfully!"
        )
    )
})

const deactivateProduct = asyncHandler(async (req, res) => {

    const {productId} = req.params

    if(!productId?.trim())
    {
        throw new ApiError(400, "Product is is missing!")
    }

    if(!isValidObjectId(productId))
    {
        throw new ApiError(400, "Invalid Product Id!")
    }

    const deactivate = await Product.findByIdAndUpdate(
        productId,
        {
            $set:{
                isActive: false
            }
        },
        {new: true}
    )

    if(!deactivate)
    {
        throw new ApiError(404, "No Product Found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            "Product deactivated sucessfully!"
        )
    )

})

const deleteProduct = asyncHandler(async (req, res) => {

    const {productId} = req.params

    if(!productId?.trim())
    {
        throw new ApiError(400, "Product is is missing!")
    }

    if(!isValidObjectId(productId))
    {
        throw new ApiError(400, "Invalid Product Id!")
    }

    if(await InventoryMovement.exists({"items.product": productId}) || await Loan.exists({expectedSettlementProduct: productId}))
    {
        throw new ApiError(409, "This product is used in receipts or loans, deactivate it instead!")
    }

    if(await Product.exists({_id: productId, stockAdjustment: {$nin: [0, null]}}))
    {
        throw new ApiError(409, "This product has stock, deactivate it instead!")
    }

    const deleteProduct = await Product.findByIdAndDelete(productId)

    if(!deleteProduct)
    {
        throw new ApiError(404, "No Product Found!")
    }

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            {},
            "Product deleted sucessfully!"
        )
    )
})

// Only the owner says how much there is. Receipts are counted on top of it.
const setStock = asyncHandler(async (req, res) => {

    if(req.user.role !== "SUPER_ADMIN") throw new ApiError(403, "Only a SUPER_ADMIN can do this!")

    const {productId} = req.params
    const {quantity} = req.body

    if(!isValidObjectId(productId))
    {
        throw new ApiError(400, "Invalid Product Id!")
    }

    if(!Number.isFinite(quantity) || quantity < 0)
    {
        throw new ApiError(400, "Stock quantity must be zero or more!")
    }

    const product = await mongoose.connection.transaction(async (session) => {

        const product = await Product.findById(productId).session(session)

        if(!product) throw new ApiError(404, "No Product Found!")

        const fromReceipts = await countReceipts(product._id, product.unitOfMeasurement, session)
        const stockAdjustment = Math.round((quantity - fromReceipts) * 1000) / 1000

        // Always written, so a sale at the same moment has to wait
        return Product.findByIdAndUpdate(productId, {$set: {stockAdjustment}}, {new: true, session})
    })

    return res
    .status(200)
    .json(
        new ApiResponse(
            200,
            product,
            "Stock Set Successfully!"
        )
    )
})

export {createProduct, getAllProducts, getProductById, setStock, updateProduct, deactivateProduct, deleteProduct}