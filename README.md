# InputBox Chunker

A lightweight web app that chunks long text (especially markdown) into roughly 2700-character pieces at sentence boundaries, with one-click copy for each chunk.

Built for sharing content with Oliver and other AI interfaces that have limited input lengths.

## Usage

1. Open `index.html` in a browser (double-click or drag into a browser window).
2. Paste your markdown or plain text into the input area.
3. Adjust the chunk size if needed (default: 2700 characters).
4. Click **Chunk it**.
5. Copy each chunk with the **Copy** button next to it.

## How It Works

- Splits text at sentence boundaries (`.`, `!`, `?`) when possible.
- Prefers paragraph breaks (`\n\n`) when near the chunk limit.
- Falls back to newlines, then spaces, if no sentence boundary is found.
- Each chunk shows its character count for reference.

## Setup

No build step required. The app is plain HTML, CSS, and JavaScript.

To run locally with a simple server (optional):

```bash
# Python 3
python -m http.server 8000

# Node (npx)
npx serve .
```

Then open `http://localhost:8000` in your browser.

You can also open `index.html` directly as a file; it works without a server.

## Files

- `index.html` – Main page structure
- `styles.css` – Layout and styling
- `script.js` – Chunking logic and copy behavior
