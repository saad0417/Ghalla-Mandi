const LONGEST = 2000;

// Phone photos are often over the 5 MB limit and slow to send, so they are made smaller first
export const shrinkPicture = async (file) => {
    const image = await createImageBitmap(file);
    const scale = Math.min(1, LONGEST / Math.max(image.width, image.height));

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();

    return new Promise((resolve, reject) => {
        const save = (blob) => (blob ? resolve(new File([blob], `picture.${blob.type.split("/")[1]}`, { type: blob.type })) : reject(new Error("Not a picture")));

        // WebP is about a third smaller. A browser that cannot make it answers with a large PNG, so it makes a JPEG.
        canvas.toBlob((blob) => (blob?.type === "image/webp" ? save(blob) : canvas.toBlob(save, "image/jpeg", 0.85)), "image/webp", 0.82);
    });
};
