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

// The single answer value (one value, updated/replaced on each submit)
let answer = null;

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

// GET /clear-images — delete all posted images and reset the answer
app.get('/clear-images', (req, res) => {
  // Delete the files from disk
  try {
    fs.readdirSync(UPLOAD_DIR).forEach((name) => {
      fs.unlinkSync(path.join(UPLOAD_DIR, name));
    });
  } catch (e) {
    // ignore
  }
  uploadedImages.length = 0;
  answer = null;
  res.json({
    message: 'All images cleared',
    uploadedImages: uploadedImages.length,
    answer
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

// GET /images — return every uploaded image in queue order (oldest first)
app.get('/images', (req, res) => {
  res.json({
    images: uploadedImages.map((name) => ({ filename: name, url: '/uploads/' + name }))
  });
});

// GET /advance — remove the current (front/oldest) image and its file,
// so the next queued image moves into the active slot
app.get('/advance', (req, res) => {
  if (uploadedImages.length === 0) {
    return res.json({ message: 'No images to advance', images: [] });
  }
  const removed = uploadedImages.shift();
  try {
    fs.unlinkSync(path.join(UPLOAD_DIR, removed));
  } catch (e) {
    // ignore — the in-memory queue is the source of truth for the UI
  }
  res.json({
    message: 'Advanced to next image',
    removed,
    images: uploadedImages.map((name) => ({ filename: name, url: '/uploads/' + name }))
  });
});

// POST /answer — update the single answer value
app.post('/answer', (req, res) => {
  const { value } = req.body;
  if (value === undefined || value === null) {
    return res.status(400).json({ error: 'answer value is required' });
  }
  answer = value;
  res.json({ message: 'Answer updated', answer });
});

// GET /answer — return the answer variable
app.get('/answer', (req, res) => {
  res.json({ answer });
});

// Serve uploaded images and the static frontend
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(PUBLIC_DIR));

// Only start listening when run directly (not when imported by tests)
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
  });
}

module.exports = app;
