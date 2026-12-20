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

// POST /upload — accept an image upload (a new question)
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

// ---- Answer feature: one answer set per question (image) ----

// Each question has an image and an array of selected options.
// A question can have one answer (e.g. [1]) or multiple (e.g. [2, 3]).
let questions = [];

// POST /answer — set the answer (array of selected options) for a question image
app.post('/answer', (req, res) => {
  const { image, answer } = req.body;
  if (!image) {
    return res.status(400).json({ error: 'image is required' });
  }
  if (!Array.isArray(answer) || answer.length === 0) {
    return res.status(400).json({ error: 'answer must be a non-empty array of options' });
  }
  const existing = questions.find((q) => q.image === image);
  if (existing) {
    existing.answer = answer;
  } else {
    questions.push({ image, answer });
  }
  res.json({ questions });
});

// GET /answer — return all questions with their answers
app.get('/answer', (req, res) => {
  res.json({ questions });
});

// Serve uploaded images and the static frontend
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(PUBLIC_DIR));

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
