import {v2 as cloudinary} from 'cloudinary'
import {ApiError} from './ApiError.js'

cloudinary.config({ 
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
    api_key: process.env.CLOUDINARY_API_KEY, 
    api_secret: process.env.CLOUDINARY_API_SECRET
});


// The temporary file is deleted by removeTempFiles when the request ends
const uploadOnCloudinary = async (localFilePath, folder) => {
    try 
    {
        if(!localFilePath) return null

        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "image",
            allowed_formats: ["jpg", "png", "webp"], // Cloudinary checks the real content, not only the file name
            type: "authenticated", // the image cannot be opened without a signed link
            folder: folder
        })

        // The signature opens the image forever, so it must not be saved in the database
        response.secure_url = response.secure_url.replace(/\/s--[^/]+--\//, "/")

        return response    
    } 
    catch (error) 
    {
        console.log("Cloudinary upload error:", error?.message || error)
        return null
    }
}

// Uploads all files together. If one fails, the others are deleted again.
const uploadAll = async (files) => {

    const images = await Promise.all(files.map(({path, folder}) => uploadOnCloudinary(path, folder)))

    if(images.every(Boolean)) return images

    await deleteAll(images)

    throw new ApiError(502, "The images could not be uploaded! Check that they are real JPG, PNG or WEBP images and try again.")
}

const deleteAll = (images) =>
    Promise.all(images.filter(Boolean).map((image) => deleteFromCloudinary(image.public_id)))

// Reads the details of an image from the url saved in the database
const parseImageUrl = (url) => {

    const parts = url?.match(/\/(image|raw|video)\/(upload|authenticated)\/(?:v\d+\/)?(.+)\.([^./]+)$/)

    if(!parts) return null

    const [, resourceType, type, publicId, format] = parts

    return {resourceType, type, publicId: decodeURIComponent(publicId), format}
}

// A link that stops working after 10 minutes, this is what the frontend gets
const getPrivateLink = (url) => {

    const image = parseImageUrl(url)

    if(!image) return null

    return cloudinary.utils.private_download_url(image.publicId, image.format, {
        resource_type: image.resourceType,
        type: image.type,
        expires_at: Math.floor(Date.now() / 1000) + 10 * 60
    })
}

const deleteImageByUrl = async (url) => {
    const image = parseImageUrl(url)
    return image && deleteFromCloudinary(image.publicId, image.resourceType, image.type)
}

const deleteFromCloudinary = async (publicId, resourceType = "image", type = "authenticated") => {
    try {
        if (!publicId) return null

        const response = await cloudinary.uploader.destroy(publicId, {
            resource_type: resourceType,
            type
        })

        return response

    } catch (error) {
        console.log("Cloudinary deletion error:", error)
        return null
    }
}

export {uploadAll, deleteAll, deleteImageByUrl, getPrivateLink, parseImageUrl}
