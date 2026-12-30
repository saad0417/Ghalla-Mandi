import {v2 as cloudinary} from 'cloudinary'
import fs from 'fs' // file system for file handling.

cloudinary.config({ 
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME, 
    api_key: process.env.CLOUDINARY_API_KEY, 
    api_secret: process.env.CLOUDINARY_API_SECRET
});


const uploadOnCloudinary = async (localFilePath, folder) => {
    try 
    {
        if(!localFilePath) return null

        // upload file on cloudinay...
        const response = await cloudinary.uploader.upload(localFilePath, {
            resource_type: "auto", // png, jpg, mp3, mp4 etc...
            type: "authenticated", // the image cannot be opened without a signed link
            folder: folder
        })

        // The signature opens the image forever, so it must not be saved in the database
        response.secure_url = response.secure_url.replace(/\/s--[^/]+--\//, "/")

        // File uploaded successfully...
        // console.log("File successfully uploaded on cloudinary", response.url);
        // console.log("File successfully uploaded on cloudinary", response);
        fs.unlinkSync(localFilePath)
        return response    
    } 
    catch (error) 
    {
        // removes the locally saved temporary file as the file operation failed
        if (fs.existsSync(localFilePath)) 
        {
            fs.unlinkSync(localFilePath)
        }
        return null
    }
}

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

export {uploadOnCloudinary, deleteFromCloudinary, deleteImageByUrl, getPrivateLink, parseImageUrl}
