const API_BASE_URL = "";
const API_ORIGIN = API_BASE_URL.replace(/\/+$/, "");

const form = document.getElementById("form");
const urlInput = document.getElementById("urlInput");
const submitBtn = document.getElementById("submitBtn");
const spinner = submitBtn?.querySelector(".spinner");
const btnText = submitBtn?.querySelector(".btnText");

const resultBox = document.getElementById("result");
const shortLinkEl = document.getElementById("shortLink");
const origLine = document.getElementById("origLine");
const copyBtn = document.getElementById("copyBtn");
const openBtn = document.getElementById("openBtn");
const errorBox = document.getElementById("error");

const toast = document.getElementById("toast");

const historyBox = document.getElementById("history");
const clearHistoryBtn = document.getElementById("clearHistory");

const qrImg = document.getElementById("qrImg");
const downloadQrBtn = document.getElementById("downloadQrBtn");

const STORAGE_KEY = "url_redirect__history_v1";

// ---------- UI helpers ----------
function showToast(text) {
  if (!toast) return;
  toast.textContent = text;
  toast.classList.remove("hidden");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.add("hidden"), 1700);
}

function setLoading(isLoading) {
  if (!submitBtn) return;
  submitBtn.disabled = isLoading;
  if (spinner) spinner.style.display = isLoading ? "inline-block" : "none";
  if (btnText) btnText.textContent = isLoading ? "Сокращаю..." : "Сократить";
}

function showError(msg) {
  if (!errorBox) return;
  errorBox.textContent = msg;
  errorBox.classList.remove("hidden");
}

function clearError() {
  if (!errorBox) return;
  errorBox.classList.add("hidden");
  errorBox.textContent = "";
}

function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function getShortUrlFromLinkOut(data) {
  return data?.short_url ?? null;
}

// ---------- History ----------
function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveHistory(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 10)));
}

function pushHistory(original, short) {
  const items = loadHistory();
  const next = [{ original, short, ts: Date.now() }, ...items.filter((x) => x.short !== short)];
  saveHistory(next);
  renderHistory();
}

function createEmptyState() {
  const wrap = document.createElement("div");
  wrap.className = "emptyState";

  const title = document.createElement("div");
  title.className = "emptyTitle";
  title.textContent = "Пока пусто";

  const text = document.createElement("div");
  text.className = "emptyText";
  text.textContent = "Сократи первую ссылку — здесь появится история.";

  wrap.appendChild(title);
  wrap.appendChild(text);
  return wrap;
}

function renderHistory() {
  if (!historyBox) return;

  const items = loadHistory();
  historyBox.innerHTML = "";

  if (!items.length) {
    historyBox.classList.add("empty");
    historyBox.appendChild(createEmptyState());
    return;
  }

  historyBox.classList.remove("empty");

  for (const it of items) {
    const row = document.createElement("div");
    row.className = "item";

    const meta = document.createElement("div");
    meta.className = "itemMeta";

    const top = document.createElement("div");
    top.className = "itemTop";

    const a = document.createElement("a");
    a.href = it.short;
    a.target = "_blank";
    a.rel = "noreferrer";
    a.textContent = it.short;
    top.appendChild(a);

    const bottom = document.createElement("div");
    bottom.className = "itemBottom";
    bottom.textContent = it.original;

    meta.appendChild(top);
    meta.appendChild(bottom);

    const btns = document.createElement("div");
    btns.className = "itemBtns";

    const copy = document.createElement("button");
    copy.className = "chip small";
    copy.type = "button";
    copy.textContent = "Копия";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(it.short);
        showToast("Скопировано");
      } catch {
        showToast("Не удалось скопировать");
      }
    });

    const open = document.createElement("a");
    open.className = "chip small";
    open.href = it.short;
    open.target = "_blank";
    open.rel = "noreferrer";
    open.textContent = "Открыть";

    btns.appendChild(copy);
    btns.appendChild(open);

    row.appendChild(meta);
    row.appendChild(btns);

    historyBox.appendChild(row);
  }
}

// ---------- API ----------
async function createLink(originalUrl) {
  const res = await fetch(`${API_ORIGIN}/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ original_url: originalUrl }),
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    /* ignore */
  }

  if (!res.ok) {
    let msg = "Не удалось сократить ссылку.";
    if (data?.detail) {
      if (Array.isArray(data.detail) && data.detail[0]?.msg) msg = data.detail[0].msg;
      else if (typeof data.detail === "string") msg = data.detail;
    }
    throw new Error(msg);
  }

  return data;
}

// ---------- QR (image + download) ----------
let qrObjectUrl = null;

function dataUriToBlob(dataUri) {
  const [meta, data] = String(dataUri).split(",", 2);
  const isBase64 = /;base64/i.test(meta);
  const mime = (meta.match(/data:([^;]+)/i) || [])[1] || "application/octet-stream";

  let bytes;
  if (isBase64) {
    const bin = atob(data || "");
    bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  } else {
    // часто svg приходит как utf8
    const text = decodeURIComponent(data || "");
    bytes = new TextEncoder().encode(text);
  }

  return { blob: new Blob([bytes], { type: mime }), mime };
}

function mimeToExt(mime) {
  if (mime === "image/svg+xml") return "svg";
  if (mime === "image/png") return "png";
  if (mime === "image/jpeg") return "jpg";
  if (mime === "image/webp") return "webp";
  return "bin";
}

function setQr(dataUri, fileBaseName = "qr") {
  // очистка старого object url
  if (qrObjectUrl) {
    URL.revokeObjectURL(qrObjectUrl);
    qrObjectUrl = null;
  }

  // картинка
  if (qrImg) {
    if (dataUri) {
      qrImg.src = dataUri;
      qrImg.classList.remove("hidden");
    } else {
      qrImg.removeAttribute("src");
      qrImg.classList.add("hidden");
    }
  }

  // кнопка скачать
  if (downloadQrBtn) {
    if (dataUri) {
      const { blob, mime } = dataUriToBlob(dataUri);
      const ext = mimeToExt(mime);
      qrObjectUrl = URL.createObjectURL(blob);

      downloadQrBtn.href = qrObjectUrl;
      downloadQrBtn.download = `${fileBaseName}.${ext}`;
      downloadQrBtn.classList.remove("hidden");
    } else {
      downloadQrBtn.removeAttribute("href");
      downloadQrBtn.removeAttribute("download");
      downloadQrBtn.classList.add("hidden");
    }
  }
}

window.addEventListener("beforeunload", () => {
  if (qrObjectUrl) URL.revokeObjectURL(qrObjectUrl);
});

// ---------- Events ----------
form?.addEventListener("submit", async (e) => {
  e.preventDefault();
  clearError();
  setQr(null);

  const original = (urlInput?.value || "").trim();
  if (!isValidUrl(original)) {
    showError("Введите корректный URL, начинающийся с http:// или https://");
    return;
  }

  setLoading(true);

  try {
    const data = await createLink(original);
    const short = getShortUrlFromLinkOut(data);

    if (!short) throw new Error("API не вернул short_url");

    if (shortLinkEl) {
      shortLinkEl.textContent = short;
      shortLinkEl.href = short;
    }

    if (openBtn) openBtn.href = short;
    if (origLine) origLine.textContent = `Оригинал: ${original}`;

    const code = data?.code || "link";
    setQr(data?.qr_data_uri, `qr-${code}`);

    resultBox?.classList.remove("hidden");
    pushHistory(original, short);

    showToast("Готово ✨");
  } catch (err) {
    showError(err?.message || "Ошибка запроса.");
  } finally {
    setLoading(false);
  }
});

copyBtn?.addEventListener("click", async () => {
  const v = shortLinkEl?.textContent || "";
  if (!v) return;
  try {
    await navigator.clipboard.writeText(v);
    showToast("Скопировано");
  } catch {
    showToast("Не удалось скопировать");
  }
});

clearHistoryBtn?.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  renderHistory();
  showToast("История очищена");
});

renderHistory();