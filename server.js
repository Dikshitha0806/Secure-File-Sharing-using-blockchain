const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const multer = require("multer");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());

// MongoDB connection
mongoose.connect("mongodb://localhost:27017/BlockchainDB")
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// File schema
const fileSchema = new mongoose.Schema({
    filename: String,
    hash: String,
    uploaderEmail: String
});
const File = mongoose.model("File", fileSchema);

// Ensure uploads folder exists
const uploadDir = path.join(__dirname, "uploads");
if(!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

// Multer setup
const storage = multer.diskStorage({
    destination: function(req, file, cb){ cb(null, "uploads"); },
    filename: function(req, file, cb){ cb(null, Date.now() + "-" + file.originalname); }
});
const upload = multer({ storage });

// Upload file
app.post("/upload", upload.single("file"), async (req, res) => {
    const filePath = req.file.path;
    const fileBuffer = fs.readFileSync(filePath);
    const hash = crypto.createHash("sha256").update(fileBuffer).digest("hex");

    const fileRecord = new File({
        filename: req.file.filename,
        hash,
        uploaderEmail: req.body.email
    });
    await fileRecord.save();

    res.json({
        message: "File uploaded successfully",
        filename: req.file.filename,
        hash,
        link: 'http://localhost:5000/uploads/${req.file.filename}'
    });
});


// Serve uploaded files
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Delete file
app.delete("/delete/:filename/:email", async (req, res) => {
    const { filename, email } = req.params;
    const fileRecord = await File.findOne({ filename });
    if(!fileRecord) return res.status(404).send("File not found");
    if(fileRecord.uploaderEmail !== email) return res.status(403).send("Unauthorized deletion attempt!");

    const filePath = path.join(__dirname, "uploads", filename);
    if(fs.existsSync(filePath)) fs.unlinkSync(filePath);
    await File.deleteOne({ filename });

    res.send("File deleted successfully!");
});

// Start server
app.listen(5000, () => console.log("Server running on port 5000"));