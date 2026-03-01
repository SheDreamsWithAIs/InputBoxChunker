/**
 * Chunk text at sentence boundaries, targeting ~maxChars per chunk.
 * Prefers: paragraph breaks (\n\n), sentence ends (. ! ?), newlines, spaces.
 */
function chunkAtSentences(text, maxChars = 2700) {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const chunks = [];
  let remaining = trimmed;

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }

    const segment = remaining.slice(0, maxChars + 300);
    let cutPoint = maxChars;

    // 1. Prefer paragraph breaks (\n\n)
    const paraBreak = segment.lastIndexOf("\n\n", maxChars);
    if (paraBreak > maxChars * 0.5) {
      cutPoint = paraBreak + 2;
    } else {
      // 2. Sentence boundaries: . ! ? followed by space or end
      const sentenceRegex = /[.!?](?=\s|$)/g;
      let match;
      let lastMatch = -1;
      while ((match = sentenceRegex.exec(segment)) !== null) {
        if (match.index <= maxChars) {
          lastMatch = match.index + 1;
        }
      }
      if (lastMatch > maxChars * 0.3) {
        cutPoint = lastMatch;
      } else {
        // 3. Newline
        const newline = segment.lastIndexOf("\n", maxChars);
        if (newline > 0) {
          cutPoint = newline + 1;
        } else {
          // 4. Last space
          const space = segment.lastIndexOf(" ", maxChars);
          if (space > 0) {
            cutPoint = space + 1;
          }
          // else: hard cut at maxChars
        }
      }
    }

    chunks.push(remaining.slice(0, cutPoint).trim());
    remaining = remaining.slice(cutPoint).trim();
  }

  return chunks;
}

/**
 * Chunk code at line boundaries. Never splits mid-line.
 * Prefers blank lines (\n\n), then any newline, then space.
 * Avoids breaking after a line that ends with { or [ so chunks don't end with orphaned opening brackets.
 */
function chunkAtCode(text, maxChars = 2700) {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const chunks = [];
  let remaining = trimmed;

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }

    const segment = remaining.slice(0, maxChars + 100);
    let cutPoint = maxChars;

    const blankLine = segment.lastIndexOf("\n\n", maxChars);
    if (blankLine > maxChars * 0.3) {
      cutPoint = blankLine + 2;
    } else {
      let candidate = segment.lastIndexOf("\n", maxChars);
      if (candidate >= 0) {
        while (candidate >= 0) {
          const lineStart = candidate > 0 ? segment.lastIndexOf("\n", candidate - 1) + 1 : 0;
          const lineContent = segment.slice(lineStart, candidate);
          const lineEnd = lineContent.trimEnd();
          if (!lineEnd.endsWith("{") && !lineEnd.endsWith("[")) {
            cutPoint = candidate + 1;
            break;
          }
          candidate = candidate > 0 ? segment.lastIndexOf("\n", candidate - 1) : -1;
        }
        if (candidate < 0) {
          cutPoint = segment.lastIndexOf("\n", maxChars) + 1;
        }
      } else {
        const lastSpace = segment.lastIndexOf(" ", maxChars);
        cutPoint = lastSpace > 0 ? lastSpace + 1 : maxChars;
      }
    }

    chunks.push(remaining.slice(0, cutPoint).trim());
    remaining = remaining.slice(cutPoint).trim();
  }

  return chunks;
}

/**
 * Chunk markdown respecting structure: paragraphs, code fences, headers, lists.
 * Fallback to sentence boundaries, newlines, spaces.
 */
function chunkAtMarkdown(text, maxChars = 2700) {
  const trimmed = text.trim();
  if (!trimmed) return [];

  const chunks = [];
  let remaining = trimmed;

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }

    const segment = remaining.slice(0, maxChars + 300);
    const lines = segment.split("\n");
    let cutPoint = maxChars;
    let bestBreak = -1;
    let bestPriority = -1;

    let pos = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const lineEnd = pos + line.length;
      const nextLineStart = lineEnd + 1;

      const isBlank = line.trim() === "";
      const isParaBreak = isBlank && i > 0 && lines[i - 1].trim() !== "";
      const isCodeFence = /^\s*`{3,}/.test(line);
      const isHeader = /^#+\s/.test(line);

      let priority = 0;
      let breakAt = -1;

      if (isParaBreak && lineEnd <= maxChars) {
        priority = 4;
        breakAt = nextLineStart;
      } else if (isCodeFence && lineEnd <= maxChars) {
        priority = 3;
        breakAt = nextLineStart;
      } else if (isHeader && pos <= maxChars) {
        priority = 2;
        breakAt = pos;
      } else if (isBlank && lineEnd <= maxChars) {
        priority = 1;
        breakAt = nextLineStart;
      }

      if (priority > bestPriority && breakAt > 0) {
        bestPriority = priority;
        bestBreak = breakAt;
      }
      pos = nextLineStart;
    }

    if (bestBreak > 0) {
      cutPoint = Math.min(bestBreak, segment.length);
    } else {
      const sentenceRegex = /[.!?](?=\s|$)/g;
      let match;
      let lastMatch = -1;
      while ((match = sentenceRegex.exec(segment)) !== null) {
        if (match.index <= maxChars) lastMatch = match.index + 1;
      }
      if (lastMatch > maxChars * 0.3) {
        cutPoint = lastMatch;
      } else {
        const newline = segment.lastIndexOf("\n", maxChars);
        cutPoint = newline > 0 ? newline + 1 : segment.lastIndexOf(" ", maxChars) + 1 || maxChars;
      }
    }

    chunks.push(remaining.slice(0, cutPoint).trim());
    remaining = remaining.slice(cutPoint).trim();
  }

  return chunks;
}

function chunk(text, maxChars, mode) {
  if (mode === "code") return chunkAtCode(text, maxChars);
  if (mode === "markdown") return chunkAtMarkdown(text, maxChars);
  return chunkAtSentences(text, maxChars);
}

function formatCharCount(n) {
  return n.toLocaleString();
}

function renderChunks(chunks) {
  const container = document.getElementById("chunks-container");
  container.innerHTML = "";

  if (chunks.length === 0) {
    container.innerHTML = '<p class="empty-state">Paste text above and click "Chunk it" to split it into copyable pieces.</p>';
    return;
  }

  chunks.forEach((chunk, index) => {
    const card = document.createElement("div");
    card.className = "chunk-card";

    const header = document.createElement("div");
    header.className = "chunk-header";

    const title = document.createElement("h2");
    title.className = "chunk-title";
    title.textContent = `Chunk ${index + 1} of ${chunks.length} (${formatCharCount(chunk.length)} chars)`;

    const copyBtn = document.createElement("button");
    copyBtn.className = "copy-btn";
    copyBtn.type = "button";
    copyBtn.textContent = "Copy";
    copyBtn.setAttribute("aria-label", `Copy chunk ${index + 1}`);

    copyBtn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(chunk);
        copyBtn.textContent = "Copied!";
        copyBtn.classList.add("copied");
        setTimeout(() => {
          copyBtn.textContent = "Copy";
          copyBtn.classList.remove("copied");
        }, 2000);
      } catch (err) {
        copyBtn.textContent = "Failed";
        setTimeout(() => {
          copyBtn.textContent = "Copy";
        }, 2000);
      }
    });

    const content = document.createElement("pre");
    content.className = "chunk-content";
    content.textContent = chunk;

    header.appendChild(title);
    header.appendChild(copyBtn);
    card.appendChild(header);
    card.appendChild(content);
    container.appendChild(card);
  });
}

function init() {
  const textInput = document.getElementById("text-input");
  const chunkSizeInput = document.getElementById("chunk-size");
  const chunkBtn = document.getElementById("chunk-btn");

  chunkBtn.addEventListener("click", () => {
    const text = textInput.value;
    const maxChars = Math.max(100, Math.min(10000, parseInt(chunkSizeInput.value, 10) || 2700));
    const mode = document.querySelector('input[name="content-type"]:checked')?.value || "plain";
    const chunks = chunk(text, maxChars, mode);
    renderChunks(chunks);
  });
}

document.addEventListener("DOMContentLoaded", init);
