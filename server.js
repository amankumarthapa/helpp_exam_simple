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
// Multiple-answers mode: when on, every submitted answer is also kept in a list
let multipleAnswersMode = false;
const submittedAnswers = [];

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
  submittedAnswers.length = 0;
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

// POST /answer — update the answer value (a single value, or a list in multiple mode)
app.post('/answer', (req, res) => {
  const { value } = req.body;
  if (value === undefined || value === null) {
    return res.status(400).json({ error: 'answer value is required' });
  }
  if (Array.isArray(value)) {
    // A list answer must be non-empty, with valid option values
    if (value.length === 0) {
      return res.status(400).json({ error: 'answer list must not be empty' });
    }
    const valid = value.every((v) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 4);
    if (!valid) {
      return res.status(400).json({ error: 'answer list values must be integers 1-4' });
    }
  } else if (typeof value !== 'number' || !Number.isInteger(value) || value < 1 || value > 4) {
    return res.status(400).json({ error: 'answer value must be a number 1-4' });
  }
  answer = value;
  // In multiple mode, also keep every answer that gets submitted
  if (multipleAnswersMode) {
    submittedAnswers.push(value);
  }
  res.json({ message: 'Answer updated', answer, submittedAnswers });
});

// GET /answer — return the answer variable
app.get('/answer', (req, res) => {
  res.json({ answer });
});

// POST /set-answer-mode — switch between single/multiple answer modes
// Body: { mode: "single" | "multiple" }. Only resets the answer history when
// turning multiple mode back on, so a live multiple-mode session keeps its values.
app.post('/set-answer-mode', (req, res) => {
  const { mode } = req.body || {};
  const enabling = mode === 'multiple';
  if (mode !== 'single' && mode !== 'multiple') {
    return res.status(400).json({ error: 'mode must be "single" or "multiple"' });
  }
  if (enabling) {
    submittedAnswers.length = 0;
  }
  multipleAnswersMode = enabling;
  res.json({ message: mode + ' answer mode', mode, submittedAnswers });
});

// GET /answers — return the list of answers submitted while in multiple mode
app.get('/answers', (req, res) => {
  res.json({ multipleAnswersMode, submittedAnswers });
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
