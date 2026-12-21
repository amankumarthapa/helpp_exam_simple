// Tests for the /clear-images endpoint and the single answer value behavior.
// Run with: node test-clear.js  (exit code 0 = pass, non-zero = fail)

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const app = require('./server');

const UPLOAD_DIR = path.join(__dirname, 'uploads');
const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function pngBuf() {
  return Buffer.from(PNG_BASE64, 'base64');
}

async function upload(base) {
  const form = new FormData();
  form.append('image', new Blob([pngBuf()], { type: 'image/png' }), 'q.png');
  const res = await fetch(base + '/upload', { method: 'POST', body: form });
  assert.strictEqual(res.status, 200, 'upload should return 200');
  return res.json();
}

async function main() {
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://localhost:${server.address().port}`;
  let pass = 0;

  try {
    // --- Test 1: clear on empty directory (no error, resets to null) ---
    {
      const res = await fetch(base + '/clear-images');
      assert.strictEqual(res.status, 200, 'clear-images should return 200');
      const data = await res.json();
      assert.deepStrictEqual(data, { message: 'All images cleared', uploadedImages: 0, answer: null });
      assert.strictEqual(fs.readdirSync(UPLOAD_DIR).length, 0, 'uploads dir should be empty');
      pass++;
    }

    // --- Test 2: upload a file, then clear removes it ---
    {
      await upload(base);
      assert.strictEqual(fs.readdirSync(UPLOAD_DIR).length, 1, 'one file should exist after upload');

      const res = await fetch(base + '/clear-images');
      assert.strictEqual(res.status, 200);
      const data = await res.json();
      assert.strictEqual(data.uploadedImages, 0);
      assert.strictEqual(fs.readdirSync(UPLOAD_DIR).length, 0, 'uploads dir should be empty after clear');
      pass++;
    }

    // --- Test 3: answer resets to null after clear ---
    {
      await upload(base);
      await fetch(base + '/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: 2 })
      });
      let res = await fetch(base + '/answer');
      let data = await res.json();
      assert.strictEqual(data.answer, 2, 'answer should be 2 before clear');

      await fetch(base + '/clear-images');
      res = await fetch(base + '/answer');
      data = await res.json();
      assert.strictEqual(data.answer, null, 'answer should be null after clear');
      pass++;
    }

    // --- Test 4: single value updates/replaces (not pile-up) ---
    {
      await fetch(base + '/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value: 3 })
      });
      const res = await fetch(base + '/answer');
      const data = await res.json();
      assert.strictEqual(data.answer, 3, 'answer should be replaced by 3');
      pass++;
    }

    // --- Test 5: one submitted answer clears all pending images ---
    {
      await upload(base);
      await upload(base);
      let res = await fetch(base + '/images');
      let data = await res.json();
      assert.strictEqual(data.images.length, 2, 'two images should be queued');

      res = await fetch(base + '/advance-all');
      data = await res.json();
      assert.strictEqual(data.images.length, 0, 'all queued images should be cleared');
      assert.strictEqual(fs.readdirSync(UPLOAD_DIR).length, 0, 'all image files should be deleted');

      res = await fetch(base + '/answer');
      data = await res.json();
      assert.strictEqual(data.answer, 3, 'advance-all should keep the submitted answer');
      pass++;
    }

    // --- Test 6: options 1-6 are accepted and values above 6 are rejected ---
    {
      const postAnswer = (value) => fetch(base + '/answer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value })
      });

      let res = await postAnswer(6);
      assert.strictEqual(res.status, 200, 'option 6 should be accepted');
      let data = await res.json();
      assert.strictEqual(data.answer, 6);

      res = await postAnswer([1, 2, 3, 4, 5, 6]);
      assert.strictEqual(res.status, 200, 'a list containing options 1-6 should be accepted');

      res = await postAnswer(7);
      assert.strictEqual(res.status, 400, 'option 7 should be rejected');

      res = await postAnswer([1, 7]);
      assert.strictEqual(res.status, 400, 'a list containing option 7 should be rejected');
      pass++;
    }

    console.log(`ALL ${pass} TESTS PASSED`);
  } catch (e) {
    console.error('TEST FAILED:', e);
    process.exitCode = 1;
  } finally {
    // Cleanup: clear uploads and close server
    try {
      fs.readdirSync(UPLOAD_DIR).forEach((f) => fs.unlinkSync(path.join(UPLOAD_DIR, f)));
    } catch (e) { /* ignore */ }
    server.close();
  }
}

main();
