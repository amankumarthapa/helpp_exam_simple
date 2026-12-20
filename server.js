const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Parse JSON request bodies
app.use(express.json());

const UPLOAD_DIR = path.join(__dirname, 'uploads');
// Serve the frontend from the repo root (index.html lives here)
const PUBLIC_DIR = __dirname;

// Ensure uploads directory exists
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Sanitize an uploaded filename so it cannot inject unwanted characters (e.g. HTML)
// into the derived URL. Keeps letters, digits, dots, dashes and underscores only.
function safeFilename(name) {
  return name.replace(/[^\w.\-]/g, '_');
}

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + safeFilename(file.originalname))
});
const upload = multer({ storage });

// In-memory list of uploaded image filenames (most recent last)
const uploadedImages = [];

// Refresh from disk at startup (in case files already exist)
fs.readdirSync(UPLOAD_DIR).forEach((name) => uploadedImages.push(name));

// POST /upload — accept an image upload
app.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No image file uploaded (field name must be "image")' });
  }
  uploadedImages.push(req.file.filename);
  res.json({
    message: 'Image uploaded successfully',
    filename: req.file.filename,
    url: '/uploads/' + req.file.filename
  });
});

// GET /image — return the most recently uploaded image URL (if any)
app.get('/image', (req, res) => {
  if (uploadedImages.length === 0) {
    return res.json({ url: null });
  }
  const latest = uploadedImages[uploadedImages.length - 1];
  res.json({ url: '/uploads/' + latest });
});

// ---- Answer list feature ----

// In-memory list of submitted answers (most recent last)
let answers = [];

// POST /answer — submit a new answer (updates the current answer value)
app.post('/answer', (req, res) => {
  const { value } = req.body;
  if (value === undefined || value === null) {
    return res.status(400).json({ error: 'answer value is required' });
  }
  answers.push(value);
  res.json({
    message: 'Answer submitted',
    value,
    answers
  });
});

// GET /answer — return the answer variable (current value and full list)
app.get('/answer', (req, res) => {
  res.json({
    current: answers.length > 0 ? answers[answers.length - 1] : null,
    answers
  });
});

// Serve uploaded images and the static frontend
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(PUBLIC_DIR));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
