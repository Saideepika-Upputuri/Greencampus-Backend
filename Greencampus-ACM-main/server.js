
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

const uploadDir = path.join(__dirname, "uploads");
const databaseDir = path.join(__dirname, "database");
const reportsFile = path.join(databaseDir, "reports.json");

// Create folders if they do not exist
fs.mkdirSync(uploadDir, { recursive: true });
fs.mkdirSync(databaseDir, { recursive: true });

if (!fs.existsSync(reportsFile)) {
    fs.writeFileSync(reportsFile, "[]");
}

// Image storage settings
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDir);
    },
    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname);
        cb(null, Date.now() + extension);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            cb(new Error("Only image files are allowed."));
        }
    }
});

// STUDENT: Submit a new environmental issue
app.post("/api/reports", upload.single("image"), (req, res) => {
    try {
        const reports = JSON.parse(
            fs.readFileSync(reportsFile, "utf8")
        );

        const newReport = {
            id: Date.now().toString(),
            reporterName: req.body.reporterName,
            reporterEmail: req.body.reporterEmail,
            title: req.body.title,
            category: req.body.category,
            description: req.body.description,
            location: req.body.location,
            image: req.file ? "/uploads/" + req.file.filename : null,
            status: "Pending",
            adminImage: null,
            createdAt: new Date().toISOString()
        };

        reports.push(newReport);

        fs.writeFileSync(
            reportsFile,
            JSON.stringify(reports, null, 2)
        );

        res.status(201).json({
            message: "Report submitted successfully!",
            report: newReport
        });

    } catch (error) {
        res.status(500).json({
            message: "Unable to save report"
        });
    }
});

// GET: View all reports
app.get("/api/reports", (req, res) => {
    try {
        const reports = JSON.parse(
            fs.readFileSync(reportsFile, "utf8")
        );

        res.json(reports);

    } catch (error) {
        res.status(500).json({
            message: "Unable to load reports"
        });
    }
});

// ADMIN: Upload resolved photo and update status
app.put(
    "/api/reports/:id/resolve",
    upload.single("adminImage"),
    (req, res) => {
        try {
            const reports = JSON.parse(
                fs.readFileSync(reportsFile, "utf8")
            );

            const report = reports.find(
                item => item.id === req.params.id
            );

            if (!report) {
                return res.status(404).json({
                    message: "Report not found"
                });
            }

            report.status = "Resolved";

            if (req.file) {
                report.adminImage =
                    "/uploads/" + req.file.filename;
            }

            report.resolvedAt = new Date().toISOString();

            fs.writeFileSync(
                reportsFile,
                JSON.stringify(reports, null, 2)
            );

            res.json({
                message: "Issue resolved successfully!",
                report: report
            });

        } catch (error) {
            res.status(500).json({
                message: "Unable to resolve issue"
            });
        }
    }
);

// Serve uploaded images
app.use("/uploads", express.static(uploadDir));

// Serve website


// Start server
app.listen(PORT, () => {
    console.log(
        `GreenCampus server running at http://localhost:${PORT}`
    );
});
