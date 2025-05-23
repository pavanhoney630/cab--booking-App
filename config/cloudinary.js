const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;
const path = require("path");

cloudinary.config({
  cloud_name: process.env.CLOUD_NAME,
  api_key: process.env.CLOUD_API_KEY,
  api_secret: process.env.CLOUD_API_SECRET,
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: async (req, file) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(".", "");

    const imageFormats = ["png", "jpg", "jpeg", "webp"];
    const videoFormats = ["mp4", "mov", "avi", "mkv"];
    const documentFormats = ["pdf", "doc", "docx", "xls", "xlsx"];

    if (
      ![...imageFormats, ...videoFormats, ...documentFormats].includes(ext)
    ) {
      throw new Error(
        "Invalid file type. Allowed formats: PNG, JPG, JPEG, WEBP, MP4, MOV, AVI, MKV, PDF, DOC, DOCX, XLS, XLSX."
      );
    }

    const resource_type = imageFormats.includes(ext)
      ? "image"
      : videoFormats.includes(ext)
      ? "video"
      : "raw";

    return {
      folder: "Cab_Booking",
      resource_type,
      public_id: `${Date.now()}-${file.originalname}`,
      type: "upload",
    };
  },
});

const upload = multer({ storage });

const getCloudinaryUrl = (public_id, resource_type = "raw") => {
  return cloudinary.url(public_id, {
    resource_type: resource_type,
    flags: "attachment:false",
  });
};

module.exports = { upload, cloudinary, getCloudinaryUrl };
