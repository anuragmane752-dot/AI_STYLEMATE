import { api, resolveMediaUrl } from './api.js';
import { store } from './store.js';
import { escapeHtml, safeImg, showToast } from './ui.js';
import { OCCASIONS } from './views/recommend.js';
import { WARDROBE_CATEGORIES } from './views/wardrobe.js';

const CATEGORIES_NO_ALL = WARDROBE_CATEGORIES.filter((c) => c !== 'all');
let activeCameraStream = null;

function stopActiveCamera() {
  if (activeCameraStream) {
    activeCameraStream.getTracks().forEach((track) => track.stop());
    activeCameraStream = null;
  }
}

function getModalRoot() {
  return document.getElementById('modalRoot');
}

export function closeModal() {
  stopActiveCamera();
  const root = getModalRoot();
  if (!root) return;
  root.classList.add('hidden');
  root.classList.remove('flex');
  root.innerHTML = '';
}

function openModalShell(innerHtml, maxWidth = 'max-w-lg') {
  const root = getModalRoot();
  if (!root) return;
  root.innerHTML = `
    <div role="dialog" aria-modal="true" class="w-full ${maxWidth} bg-surface-container-lowest rounded-t-3xl md:rounded-3xl shadow-atelier-lg overflow-hidden atelier-border animate-atelier-in max-h-[90vh] flex flex-col">
      ${innerHtml}
    </div>
  `;
  root.classList.remove('hidden');
  root.classList.add('flex');

  root.onclick = (e) => {
    if (e.target === root) closeModal();
  };
  root.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });
}

export function openLookCanvasModal(outfitId) {
  const outfit = store.getOutfitById(outfitId);
  if (!outfit) return;
  const isFav = store.state.favourites.some((f) => f.outfit_id === outfit.outfit_id);

  openModalShell(
    `
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Interactive Look Studio • #${outfit.outfit_id}</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">${escapeHtml(outfit.title)}</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center text-on-surface">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>

    <div class="p-5 overflow-y-auto flex-1 flex flex-col gap-4">
      <div class="atelier-canvas-grid rounded-2xl p-4 md:p-5 atelier-border flex flex-col gap-4">
        <div class="flex items-center justify-between">
          <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary">${escapeHtml(outfit.occasion)} • ${escapeHtml(outfit.weather_condition)}</span>
          <span class="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">${Math.round(outfit.compatibility_score)} / 100</span>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-3 gap-3">
          ${outfit.items
            .map(
              (p) => `
            <div class="rounded-xl overflow-hidden bg-surface-container-lowest shadow-atelier-sm atelier-border flex flex-col">
              <div class="h-36 bg-surface-container-high overflow-hidden">
                ${safeImg(p.image_path, p.name, 'w-full h-full object-cover', p.name)}
              </div>
              <div class="p-2.5">
                <span class="text-[9px] font-bold uppercase text-primary block">${escapeHtml(p.category)}</span>
                <span class="text-[12px] font-semibold text-on-surface block truncate">${escapeHtml(p.name)}</span>
                <span class="text-[10px] text-tertiary capitalize">${escapeHtml(p.colour)} • ${escapeHtml(p.pattern)}</span>
              </div>
            </div>
          `
            )
            .join('')}
        </div>

        <p class="text-[12px] text-on-surface-variant italic">"${escapeHtml(outfit.reason)}"</p>
      </div>

      <div class="flex items-center gap-2.5">
        <button id="canvasFavBtn" class="flex-1 h-11 rounded-xl ${
          isFav ? 'bg-secondary-container text-on-secondary-container' : 'bg-on-surface hover:bg-primary text-surface'
        } text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors">
          <span class="material-symbols-outlined text-[18px] ${isFav ? 'filled text-error' : ''}">${isFav ? 'favorite' : 'favorite_border'}</span>
          <span>${isFav ? 'Saved in Favourites' : 'Save to Favourites'}</span>
        </button>
        <button id="canvasCameraBtn" class="h-11 px-4 rounded-xl bg-secondary-container/70 hover:bg-secondary-container text-on-secondary-container text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors">
          <span class="material-symbols-outlined text-[18px]">videocam</span>
          <span>Try on Camera</span>
        </button>
        <button data-close-modal class="h-11 px-5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[13px] font-semibold">Done</button>
      </div>
    </div>
  `,
    'max-w-2xl'
  );

  document.getElementById('canvasCameraBtn')?.addEventListener('click', () => {
    openCameraTryOnModal({ outfitId: outfit.outfit_id });
  });

  document.getElementById('canvasFavBtn')?.addEventListener('click', async () => {
    try {
      if (isFav) {
        await api.removeFavourite(outfit.outfit_id);
        showToast('Removed from Favourites', 'favorite_border');
      } else {
        await api.addFavourite(outfit.outfit_id);
        showToast('Saved to Favourites', 'favorite');
      }
      await store.refreshFavourites();
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function openGarmentModal(garmentId) {
  const item = store.state.wardrobe.find((w) => w.id === Number(garmentId));
  if (!item) return;

  const hexes = item.attributes?.hex_palette || [];

  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary">${escapeHtml(item.category)} • ${escapeHtml(item.season)}</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">${escapeHtml(item.name)}</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
    <div class="p-5 overflow-y-auto flex flex-col gap-4">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
        <div class="rounded-2xl overflow-hidden aspect-[4/5] bg-surface-container-high">
          ${safeImg(item.image_path, item.name, 'w-full h-full object-cover', item.name)}
        </div>
        <div class="flex flex-col gap-3">
          <div class="p-3 rounded-xl bg-surface-container-low atelier-border">
            <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary block">Colour &amp; Pattern</span>
            <span class="text-[15px] font-semibold text-on-surface capitalize">${escapeHtml(item.colour)} • ${escapeHtml(item.pattern)}</span>
            ${
              hexes.length
                ? `<div class="flex items-center gap-1.5 mt-2">${hexes.map((h) => `<span class="w-4 h-4 rounded-full border border-outline-variant/50" style="background:${escapeHtml(h)}" title="${escapeHtml(h)}"></span>`).join('')}</div>`
                : ''
            }
          </div>
          <div class="p-3 rounded-xl bg-surface-container-low atelier-border flex items-center justify-between">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary block">Usage Count</span>
              <span class="font-display-editorial text-[22px] font-bold text-on-surface">${item.usage_count} wears</span>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold uppercase">${escapeHtml(item.style)}</span>
          </div>
          <button id="modalLogWearBtn" class="h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors">
            <span class="material-symbols-outlined text-[18px]">check_circle</span>
            <span>Log Wear Today</span>
          </button>
          <button id="modalCameraTryOnBtn" class="h-11 rounded-xl bg-secondary-container/70 hover:bg-secondary-container text-on-secondary-container text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors">
            <span class="material-symbols-outlined text-[18px]">videocam</span>
            <span>Try On with Live Camera</span>
          </button>
          <button id="modalPairItemBtn" class="h-11 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[13px] font-semibold flex items-center justify-center gap-2 transition-colors">
            <span class="material-symbols-outlined text-[18px] text-primary">forum</span>
            <span>Ask Mate AI to Pair</span>
          </button>
        </div>
      </div>
    </div>
  `);

  document.getElementById('modalLogWearBtn')?.addEventListener('click', async () => {
    try {
      await api.updateWardrobeItem(item.id, { increment_usage: true });
      await store.refreshWardrobeAndAudit();
      showToast(`Logged wear for ${item.name}`, 'check_circle');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('modalCameraTryOnBtn')?.addEventListener('click', () => {
    openCameraTryOnModal({ garmentId: item.id });
  });

  document.getElementById('modalPairItemBtn')?.addEventListener('click', async () => {
    const promptText = `Suggest an outfit with my ${item.colour} ${item.name}.`;
    closeModal();
    store.setState((s) => ({
      ...s,
      activeTab: 'stylist',
      chatMessages: [
        ...s.chatMessages,
        { id: `u-${Date.now()}`, sender: 'user', text: promptText, time: 'Just now' }
      ]
    }));
    try {
      const res = await api.sendChat({
        message: promptText,
        location: store.state.weather?.location
      });
      store.setState((s) => ({
        ...s,
        chatMessages: [
          ...s.chatMessages,
          {
            id: `a-${Date.now()}`,
            sender: 'stylist',
            text: res.reply,
            outfit: res.suggested_outfit,
            time: 'Just now'
          }
        ]
      }));
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function openAddGarmentModal() {
  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">OpenCV &amp; Scikit-learn Vision</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Upload Garment Image</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>

    <form id="addGarmentForm" class="p-5 overflow-y-auto flex flex-col gap-3.5">
      <div class="flex flex-col gap-2">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Clothing Image (JPG, PNG, WEBP, max 5MB)</label>
        <input id="garmentPhotoInput" type="file" required accept="image/jpeg,image/png,image/webp" class="text-[12px] text-on-surface-variant file:mr-3 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-[12px] file:font-semibold file:bg-surface-container file:text-on-surface hover:file:bg-surface-container-high" />
        <div id="garmentPreviewWrap" class="hidden rounded-2xl overflow-hidden bg-surface-container-low atelier-border p-2.5 flex items-center gap-3">
          <img id="garmentPreviewImg" alt="Upload preview" class="w-16 h-20 object-cover rounded-xl bg-surface-container-high flex-shrink-0" />
          <div class="min-w-0 flex-1">
            <span class="text-[10px] font-bold uppercase tracking-wider text-primary block">Ready for Analysis</span>
            <span id="garmentPreviewMeta" class="text-[12px] text-on-surface-variant block truncate"></span>
          </div>
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Garment Name (Optional)</label>
        <input id="garmentNameInput" placeholder="e.g. Blue Oxford Shirt" class="h-10 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:border-primary focus:outline-none text-[14px]" />
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Category (Optional override)</label>
          <select id="garmentCatInput" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:border-primary focus:outline-none text-[13px]">
            <option value="">Auto-detect via AI</option>
            ${CATEGORIES_NO_ALL.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Style</label>
          <select id="garmentStyleInput" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 focus:border-primary focus:outline-none text-[13px]">
            <option value="smart casual">Smart Casual</option>
            <option value="formal">Formal</option>
            <option value="casual">Casual</option>
            <option value="old money">Old Money</option>
            <option value="minimalist">Minimalist</option>
            <option value="elegant">Elegant</option>
          </select>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Occasion Tags</label>
          <input id="garmentOccasionsInput" value="Office,College,Casual" placeholder="Office,Casual,Party" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Price ($)</label>
          <input id="garmentPriceInput" type="number" min="0" step="0.01" placeholder="120" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
      </div>

      <button type="submit" id="uploadSubmitBtn" class="h-11 w-full rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold transition-colors mt-1 flex items-center justify-center gap-2">
        <span>Analyze &amp; Save to Wardrobe</span>
      </button>
    </form>
  `);

  let previewObjectUrl = null;
  document.getElementById('garmentPhotoInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    const wrap = document.getElementById('garmentPreviewWrap');
    const img = document.getElementById('garmentPreviewImg');
    const meta = document.getElementById('garmentPreviewMeta');
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
    if (!file || !wrap || !img || !meta) {
      wrap?.classList.add('hidden');
      return;
    }
    previewObjectUrl = URL.createObjectURL(file);
    img.src = previewObjectUrl;
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    meta.textContent = `${file.name} (${sizeKb} KB)`;
    wrap.classList.remove('hidden');
  });

  document.getElementById('addGarmentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = document.getElementById('garmentPhotoInput');
    const file = fileInput?.files?.[0];
    if (!file) {
      showToast('Please select an image file', 'error');
      return;
    }

    const btn = document.getElementById('uploadSubmitBtn');
    btn.disabled = true;
    btn.innerHTML = `<span class="material-symbols-outlined text-[18px] animate-spin">sync</span><span>Analyzing Image Colours &amp; Category...</span>`;

    const fd = new FormData();
    fd.append('file', file);
    const nameVal = document.getElementById('garmentNameInput').value.trim();
    const catVal = document.getElementById('garmentCatInput').value;
    const styleVal = document.getElementById('garmentStyleInput').value;
    const occVal = document.getElementById('garmentOccasionsInput').value.trim();
    const priceVal = document.getElementById('garmentPriceInput').value.trim();

    if (nameVal) fd.append('name', nameVal);
    if (catVal) fd.append('category', catVal);
    if (styleVal) fd.append('style', styleVal);
    if (occVal) fd.append('occasion_tags', occVal);
    if (priceVal) fd.append('price', priceVal);

    try {
      const res = await api.uploadWardrobeItem(fd);
      await store.refreshWardrobeAndAudit();
      showToast(
        `Analyzed: ${res.analysis.dominant_colour} ${res.analysis.detected_category}`,
        'auto_awesome'
      );
      showUploadClassificationReview(res.item, res.analysis);
    } catch (err) {
      btn.disabled = false;
      btn.innerHTML = '<span>Analyze &amp; Save to Wardrobe</span>';
      showToast(err.message, 'error');
    }
  });
}

function showUploadClassificationReview(item, analysis) {
  const hexes = analysis.attributes?.hex_palette || [];
  const sourceBadge = analysis.is_ai_model_prediction
    ? 'AI Vision Model'
    : analysis.classifier_source === 'user-selected'
      ? 'User Selected'
      : 'Heuristic Fallback';
  const secondaryText = analysis.secondary_colour ? ` (2nd: ${analysis.secondary_colour})` : '';
  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">AI Classification Complete</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Review &amp; Confirm Garment</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>

    <form id="reviewClassificationForm" class="p-5 overflow-y-auto flex flex-col gap-4">
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-surface-container-low p-3.5 rounded-2xl atelier-border">
        <div class="sm:col-span-5 aspect-[4/5] rounded-xl overflow-hidden bg-surface-container-high">
          ${safeImg(item.image_path, item.name, 'w-full h-full object-cover', item.name)}
        </div>
        <div class="sm:col-span-7 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary">Detected Category</span>
            <span class="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px] font-bold">${Math.round(analysis.confidence * 100)}% • ${escapeHtml(sourceBadge)}</span>
          </div>
          <span class="font-display-editorial text-[20px] font-semibold text-on-surface">${escapeHtml(analysis.detected_category)}</span>

          <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary mt-1">Detected Colour &amp; Pattern</span>
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-[14px] font-semibold text-on-surface capitalize">${escapeHtml(analysis.dominant_colour)}${escapeHtml(secondaryText)} • ${escapeHtml(analysis.pattern)}</span>
            <div class="flex items-center gap-1">
              ${hexes.map((h) => `<span class="w-4 h-4 rounded-full border border-outline-variant/50" style="background:${escapeHtml(h)}" title="${escapeHtml(h)}"></span>`).join('')}
            </div>
          </div>
          <span class="text-[11px] text-tertiary capitalize">Season: ${escapeHtml(analysis.season)} • Source: ${escapeHtml(analysis.classifier_source)}</span>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Correct Category</label>
          <select id="revCat" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]">
            ${CATEGORIES_NO_ALL.map((c) => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Correct Colour</label>
          <input id="revCol" value="${escapeHtml(item.colour)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Name</label>
          <input id="revName" value="${escapeHtml(item.name)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Season</label>
          <input id="revSeason" value="${escapeHtml(item.season)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
      </div>

      <div class="flex items-center gap-2 pt-1">
        <button type="submit" class="flex-1 h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold transition-colors">
          Save Corrections
        </button>
        <button type="button" data-close-modal class="h-11 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[13px] font-semibold">
          Done
        </button>
      </div>
    </form>
  `);

  document.getElementById('reviewClassificationForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.updateWardrobeItem(item.id, {
        name: document.getElementById('revName').value.trim(),
        category: document.getElementById('revCat').value,
        colour: document.getElementById('revCol').value.trim(),
        season: document.getElementById('revSeason').value.trim()
      });
      await store.refreshWardrobeAndAudit();
      showToast('Classification updated in database', 'check_circle');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function openEditGarmentModal(garmentId) {
  const item = store.state.wardrobe.find((w) => w.id === Number(garmentId));
  if (!item) return;

  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Correct AI Metadata</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Edit ${escapeHtml(item.name)}</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
    <form id="editGarmentForm" class="p-5 overflow-y-auto flex flex-col gap-3.5">
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Name</label>
        <input id="editName" required value="${escapeHtml(item.name)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[14px]" />
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Category</label>
          <select id="editCategory" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]">
            ${CATEGORIES_NO_ALL.map((c) => `<option value="${c}" ${item.category === c ? 'selected' : ''}>${c}</option>`).join('')}
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Colour</label>
          <input id="editColour" required value="${escapeHtml(item.colour)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[14px]" />
        </div>
      </div>
      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Season</label>
          <input id="editSeason" value="${escapeHtml(item.season)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[14px]" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Price ($)</label>
          <input id="editPrice" type="number" min="0" step="0.01" value="${item.price ?? ''}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[14px]" />
        </div>
      </div>
      <label class="flex items-center gap-2 text-[13px] text-on-surface">
        <input id="editAvail" type="checkbox" ${item.is_available ? 'checked' : ''} class="rounded" />
        Available for outfit recommendations
      </label>
      <button type="submit" class="h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold">Save Changes</button>
    </form>
  `);

  document.getElementById('editGarmentForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const priceRaw = document.getElementById('editPrice').value.trim();
    try {
      await api.updateWardrobeItem(item.id, {
        name: document.getElementById('editName').value.trim(),
        category: document.getElementById('editCategory').value,
        colour: document.getElementById('editColour').value.trim(),
        season: document.getElementById('editSeason').value.trim(),
        price: priceRaw ? Number(priceRaw) : null,
        is_available: document.getElementById('editAvail').checked
      });
      await store.refreshWardrobeAndAudit();
      showToast('Updated garment details', 'check_circle');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function openContextModal() {
  const currentLoc = store.state.weather?.location || store.state.profile?.default_location || 'Paris';
  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Live Weather Sync</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Update Location</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
    <form id="contextForm" class="p-5 flex flex-col gap-4">
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">City Name</label>
        <input id="ctxCity" required value="${escapeHtml(currentLoc)}" placeholder="Paris, London, Milan, Mumbai..." class="h-11 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[14px]" />
      </div>
      <button type="submit" class="h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold transition-colors">
        Fetch Live Weather &amp; Save Default
      </button>
    </form>
  `);

  document.getElementById('contextForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const city = document.getElementById('ctxCity').value.trim();
    if (!city) return;
    try {
      const [profile, weather] = await Promise.all([
        api.updateProfile({ default_location: city }),
        api.getWeather(city)
      ]);
      store.setState({ profile, weather });
      showToast(`Weather synced for ${weather.location} (${Math.round(weather.temperature_c)}°C)`, 'wb_sunny');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}

export function openAuditModal() {
  const audit = store.state.wardrobeAudit;
  const underused = audit?.underused_items || [];
  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Usage Tracker</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Closet Audit</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
    <div class="p-5 overflow-y-auto flex flex-col gap-4">
      <div class="grid grid-cols-3 gap-2.5 text-center">
        <div class="p-3 rounded-xl bg-surface-container-low atelier-border">
          <span class="font-display-editorial text-[24px] font-bold text-on-surface">${audit?.total_items ?? 0}</span>
          <span class="text-[10px] font-bold uppercase text-tertiary block">Total Items</span>
        </div>
        <div class="p-3 rounded-xl bg-surface-container-low atelier-border">
          <span class="font-display-editorial text-[24px] font-bold text-primary">${audit?.available_items ?? 0}</span>
          <span class="text-[10px] font-bold uppercase text-tertiary block">Available</span>
        </div>
        <div class="p-3 rounded-xl bg-surface-container-low atelier-border">
          <span class="font-display-editorial text-[24px] font-bold text-on-surface">${underused.length}</span>
          <span class="text-[10px] font-bold uppercase text-tertiary block">Underused</span>
        </div>
      </div>

      <p class="text-[13px] text-on-surface-variant">${escapeHtml(audit?.suggested_combinations_note || '')}</p>

      <div class="flex flex-col gap-2">
        ${underused
          .map(
            (u) => `
          <div class="flex items-center justify-between p-3 rounded-xl bg-surface-container-low atelier-border">
            <div class="flex items-center gap-3 min-w-0">
              <div class="w-11 h-12 rounded-lg overflow-hidden bg-surface-container-high flex-shrink-0">
                ${safeImg(u.image_path, u.name, 'w-full h-full object-cover', u.name)}
              </div>
              <div class="min-w-0">
                <span class="text-[13px] font-semibold text-on-surface block truncate">${escapeHtml(u.name)}</span>
                <span class="text-[11px] text-tertiary">${u.usage_count} wears • ${escapeHtml(u.colour)} ${escapeHtml(u.category)}</span>
              </div>
            </div>
            <button data-audit-pair="${u.id}" class="px-3 py-1.5 rounded-full bg-on-surface text-surface text-[11px] font-semibold flex-shrink-0">Pair Now</button>
          </div>
        `
          )
          .join('')}
      </div>
    </div>
  `);

  document.querySelectorAll('[data-audit-pair]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = Number(btn.getAttribute('data-audit-pair'));
      const item = store.state.wardrobe.find((w) => w.id === id);
      if (!item) return;
      closeModal();
      const promptText = `Suggest an outfit with my ${item.colour} ${item.name}.`;
      store.setState((s) => ({
        ...s,
        activeTab: 'stylist',
        chatMessages: [
          ...s.chatMessages,
          { id: `u-${Date.now()}`, sender: 'user', text: promptText, time: 'Just now' }
        ]
      }));
      try {
        const res = await api.sendChat({ message: promptText });
        store.setState((s) => ({
          ...s,
          chatMessages: [
            ...s.chatMessages,
            { id: `a-${Date.now()}`, sender: 'stylist', text: res.reply, outfit: res.suggested_outfit, time: 'Just now' }
          ]
        }));
      } catch (err) {
        showToast(err.message, 'error');
      }
    });
  });
}

export function openProfileModal() {
  const user = store.state.user;
  const profile = store.state.profile;
  if (!user || !profile) return;

  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Profile &amp; Preferences</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">${escapeHtml(user.name)}</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>

    <form id="profileEditForm" class="p-5 overflow-y-auto flex flex-col gap-3.5">
      <div class="grid grid-cols-3 gap-3">
        <div class="col-span-2 flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Name</label>
          <input id="profName" required value="${escapeHtml(profile.name)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Age</label>
          <input id="profAge" type="number" min="13" max="120" value="${profile.age ?? ''}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Default City</label>
          <input id="profLoc" value="${escapeHtml(profile.default_location)}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Budget ($)</label>
          <input id="profBudget" type="number" min="0" value="${profile.budget ?? 500}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
        </div>
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Favourite Colours (comma-separated)</label>
        <input id="profColours" value="${escapeHtml((profile.favourite_colours || []).join(', '))}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Preferred Styles (comma-separated)</label>
        <input id="profStyles" value="${escapeHtml((profile.preferred_styles || []).join(', '))}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Preferred Occasions</label>
        <input id="profOccasions" value="${escapeHtml((profile.preferred_occasions || []).join(', '))}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
      </div>

      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Fashion Notes</label>
        <input id="profNotes" value="${escapeHtml(profile.fashion_preferences || '')}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
      </div>

      <div class="flex items-center gap-2 pt-1">
        <button type="submit" class="flex-1 h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold">Save Preferences</button>
        <button type="button" id="logoutBtn" class="h-11 px-4 rounded-xl bg-error-container text-on-error-container text-[13px] font-semibold">Sign Out</button>
      </div>
    </form>
  `);

  document.getElementById('profileEditForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const parseList = (val) =>
      val
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
    const ageVal = document.getElementById('profAge').value.trim();
    const budgetVal = document.getElementById('profBudget').value.trim();
    const locVal = document.getElementById('profLoc').value.trim() || 'Paris';

    try {
      const updated = await api.updateProfile({
        name: document.getElementById('profName').value.trim(),
        age: ageVal ? Number(ageVal) : null,
        default_location: locVal,
        budget: budgetVal ? Number(budgetVal) : null,
        favourite_colours: parseList(document.getElementById('profColours').value),
        preferred_styles: parseList(document.getElementById('profStyles').value),
        preferred_occasions: parseList(document.getElementById('profOccasions').value),
        fashion_preferences: document.getElementById('profNotes').value.trim()
      });
      const weather = await api.getWeather(locVal).catch(() => store.state.weather);
      store.setState((s) => ({
        ...s,
        profile: updated,
        user: { ...s.user, name: updated.name, age: updated.age },
        weather
      }));
      showToast('Preferences saved', 'check_circle');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  document.getElementById('logoutBtn')?.addEventListener('click', async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    const { setStoredToken } = await import('./api.js');
    setStoredToken('');
    closeModal();
    store.setState({ token: '', user: null, profile: null, wardrobe: [], recommendations: [] });
    showToast('Signed out of Atelier', 'logout');
  });
}

export function openEditPlanModal(planId) {
  const plan = store.state.weeklyPlans.find((p) => p.plan_id === Number(planId));
  if (!plan) return;

  const candidateOutfits = [
    ...store.state.recommendations,
    ...store.state.favourites.map((f) => f.outfit)
  ];
  const uniqueMap = new Map();
  candidateOutfits.forEach((o) => {
    if (o && !uniqueMap.has(o.outfit_id)) uniqueMap.set(o.outfit_id, o);
  });
  const outfitChoices = [...uniqueMap.values()];

  openModalShell(`
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">${escapeHtml(plan.day_name)} • ${escapeHtml(plan.plan_date)}</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Edit Planned Look</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>
    <form id="editPlanForm" class="p-5 flex flex-col gap-3.5">
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Occasion</label>
        <select id="planOccasion" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]">
          ${OCCASIONS.map((o) => `<option value="${o}" ${plan.occasion === o ? 'selected' : ''}>${o}</option>`).join('')}
        </select>
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Outfit</label>
        <select id="planOutfit" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]">
          ${outfitChoices
            .map(
              (o) =>
                `<option value="${o.outfit_id}" ${o.outfit_id === plan.outfit.outfit_id ? 'selected' : ''}>${escapeHtml(o.title)} (${Math.round(o.compatibility_score)}%)</option>`
            )
            .join('')}
        </select>
      </div>
      <div class="flex flex-col gap-1">
        <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Notes</label>
        <input id="planNotes" value="${escapeHtml(plan.notes || '')}" class="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-[13px]" />
      </div>
      <button type="submit" class="h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold">Update Day Plan</button>
    </form>
  `);

  document.getElementById('editPlanForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api.updateWeeklyPlan(plan.plan_id, {
        occasion: document.getElementById('planOccasion').value,
        outfit_id: Number(document.getElementById('planOutfit').value),
        notes: document.getElementById('planNotes').value.trim()
      });
      await store.refreshPlanner();
      showToast(`Updated ${plan.day_name} plan`, 'calendar_today');
      closeModal();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}


export function openCameraTryOnModal({ garmentId = null, outfitId = null } = {}) {
  const wardrobe = store.state.wardrobe || [];
  const outfit = outfitId ? store.getOutfitById(outfitId) : null;
  const candidateItems = outfit?.items?.length ? outfit.items : wardrobe;

  let initialItem = null;
  if (garmentId) {
    initialItem = wardrobe.find((w) => w.id === Number(garmentId)) || candidateItems[0] || null;
  } else if (candidateItems.length) {
    initialItem =
      candidateItems.find((it) => ['Dress', 'Shirt', 'T-shirt', 'Hoodie', 'Jacket'].includes(it.category)) ||
      candidateItems[0];
  }

  openModalShell(
    `
    <div class="px-5 py-4 border-b border-outline-variant/25 flex items-center justify-between bg-surface">
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Live Virtual Mirror</span>
        <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">Camera Body Try-On</h3>
      </div>
      <button data-close-modal class="w-9 h-9 rounded-full bg-surface-container hover:bg-surface-container-high flex items-center justify-center">
        <span class="material-symbols-outlined text-[20px]">close</span>
      </button>
    </div>

    <div class="p-4 md:p-5 overflow-y-auto flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <!-- Left: Live Camera Stage -->
      <div class="lg:col-span-7 flex flex-col gap-3">
        <div id="cameraStage" class="relative w-full aspect-[3/4] max-h-[62vh] rounded-2xl overflow-hidden bg-inverse-surface atelier-border select-none touch-none flex items-center justify-center">
          <video id="tryOnVideo" autoplay playsinline muted class="w-full h-full object-cover" style="transform: scaleX(-1);"></video>

          <div id="cameraStatusOverlay" class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-inverse-surface/85 text-surface p-6 text-center">
            <span class="material-symbols-outlined text-[34px] text-primary-fixed-dim animate-pulse">videocam</span>
            <p id="cameraStatusText" class="text-[13px] font-medium">Starting live camera...</p>
          </div>

          <img
            id="tryOnGarmentOverlay"
            src="${initialItem ? escapeHtml(resolveMediaUrl(initialItem.image_path)) : ''}"
            alt="${initialItem ? escapeHtml(initialItem.name) : 'Garment overlay'}"
            draggable="false"
            class="${initialItem ? '' : 'hidden'} absolute cursor-grab active:cursor-grabbing pointer-events-auto transition-opacity duration-150"
            style="left: 50%; top: 52%; width: 55%; transform: translate(-50%, -50%); opacity: 0.92;"
          />

          <div class="absolute bottom-3 left-3 right-3 flex items-center justify-between pointer-events-none">
            <span class="px-2.5 py-1 rounded-full bg-inverse-surface/75 backdrop-blur-md text-inverse-on-surface text-[10px] font-semibold">
              Drag garment to fit your body
            </span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" id="captureSnapshotBtn" class="flex-1 h-10 px-4 rounded-xl bg-on-surface hover:bg-primary text-surface text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors">
            <span class="material-symbols-outlined text-[18px]">photo_camera</span>
            <span>Capture Snapshot</span>
          </button>
          <button type="button" id="flipMirrorBtn" class="h-10 px-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[17px]">flip</span>
            <span>Mirror</span>
          </button>
          <button type="button" id="switchFacingBtn" class="h-10 px-3.5 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[17px]">cameraswitch</span>
            <span>Flip Cam</span>
          </button>
        </div>
      </div>

      <!-- Right: Fit & Garment Controls -->
      <div class="lg:col-span-5 flex flex-col gap-3.5 bg-surface-container-low p-4 rounded-2xl atelier-border">
        <div class="flex flex-col gap-1">
          <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Select Garment to Try On</label>
          <select id="tryOnGarmentSelect" class="h-10 px-3 rounded-xl bg-surface border border-outline-variant/60 text-[13px]">
            ${
              wardrobe.length === 0
                ? '<option value="">No wardrobe items uploaded yet</option>'
                : wardrobe
                    .map(
                      (w) =>
                        `<option value="${w.id}" ${initialItem && w.id === initialItem.id ? 'selected' : ''}>${escapeHtml(w.name)} (${escapeHtml(w.category)})</option>`
                    )
                    .join('')
            }
          </select>
        </div>

        <div class="flex flex-col gap-1">
          <div class="flex items-center justify-between">
            <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Garment Size</label>
            <span id="tryOnScaleLabel" class="text-[11px] font-bold text-primary">55%</span>
          </div>
          <input id="tryOnScaleInput" type="range" min="30" max="130" value="55" class="accent-primary w-full" />
        </div>

        <div class="flex flex-col gap-1">
          <div class="flex items-center justify-between">
            <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Opacity</label>
            <span id="tryOnOpacityLabel" class="text-[11px] font-bold text-primary">92%</span>
          </div>
          <input id="tryOnOpacityInput" type="range" min="35" max="100" value="92" class="accent-primary w-full" />
        </div>

        <div class="flex items-center justify-between gap-2 pt-1">
          <span class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Background Blend</span>
          <button type="button" id="toggleBlendBtn" class="px-3 py-1.5 rounded-full bg-surface-container-high text-on-surface text-[11px] font-semibold atelier-border">
            Mode: Normal
          </button>
        </div>

        <button type="button" id="resetTryOnFitBtn" class="h-10 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold">
          Reset Position &amp; Size
        </button>

        <p class="text-[11px] text-tertiary leading-relaxed">
          Tip: Stand 1.5–2m back in good lighting, drag the garment onto your torso, and toggle <strong>Blend: Multiply</strong> for white-background photos. Camera stays 100% local in your browser.
        </p>
      </div>
    </div>
  `,
    'max-w-4xl'
  );

  const videoEl = document.getElementById('tryOnVideo');
  const statusOverlay = document.getElementById('cameraStatusOverlay');
  const statusText = document.getElementById('cameraStatusText');
  const overlayEl = document.getElementById('tryOnGarmentOverlay');
  const stageEl = document.getElementById('cameraStage');

  let posX = 50;
  let posY = 52;
  let scalePct = 55;
  let opacityPct = 92;
  let isMirrored = true;
  let isMultiply = false;
  let facingMode = 'user';

  function applyOverlayTransform() {
    if (!overlayEl) return;
    overlayEl.style.left = `${posX}%`;
    overlayEl.style.top = `${posY}%`;
    overlayEl.style.width = `${scalePct}%`;
    overlayEl.style.opacity = `${opacityPct / 100}`;
    overlayEl.style.mixBlendMode = isMultiply ? 'multiply' : 'normal';
  }

  async function startCamera() {
    stopActiveCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (statusText) {
        statusText.textContent = 'Live camera requires HTTPS or localhost in a supported browser.';
      }
      return;
    }
    try {
      if (statusOverlay) statusOverlay.classList.remove('hidden');
      if (statusText) statusText.textContent = 'Starting live camera...';
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
      activeCameraStream = stream;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl.style.transform = isMirrored ? 'scaleX(-1)' : 'scaleX(1)';
      }
      if (statusOverlay) statusOverlay.classList.add('hidden');
    } catch (err) {
      if (statusText) {
        statusText.textContent =
          err?.name === 'NotAllowedError'
            ? 'Camera permission denied. Allow camera access in your browser bar and reopen Live Mirror.'
            : 'Unable to access camera. Check that a webcam is connected and not in use.';
      }
    }
  }

  startCamera();

  // Drag to position garment over body
  let dragging = false;
  let startClientX = 0;
  let startClientY = 0;
  let startPosX = posX;
  let startPosY = posY;

  overlayEl?.addEventListener('pointerdown', (e) => {
    dragging = true;
    startClientX = e.clientX;
    startClientY = e.clientY;
    startPosX = posX;
    startPosY = posY;
    overlayEl.setPointerCapture(e.pointerId);
  });

  overlayEl?.addEventListener('pointermove', (e) => {
    if (!dragging || !stageEl) return;
    const rect = stageEl.getBoundingClientRect();
    const dxPct = ((e.clientX - startClientX) / Math.max(rect.width, 1)) * 100;
    const dyPct = ((e.clientY - startClientY) / Math.max(rect.height, 1)) * 100;
    posX = Math.max(5, Math.min(95, startPosX + dxPct));
    posY = Math.max(5, Math.min(95, startPosY + dyPct));
    applyOverlayTransform();
  });

  const endDrag = () => {
    dragging = false;
  };
  overlayEl?.addEventListener('pointerup', endDrag);
  overlayEl?.addEventListener('pointercancel', endDrag);

  document.getElementById('tryOnGarmentSelect')?.addEventListener('change', (e) => {
    const selected = wardrobe.find((w) => w.id === Number(e.target.value));
    if (selected && overlayEl) {
      overlayEl.src = resolveMediaUrl(selected.image_path);
      overlayEl.alt = selected.name;
      overlayEl.classList.remove('hidden');
    }
  });

  document.getElementById('tryOnScaleInput')?.addEventListener('input', (e) => {
    scalePct = Number(e.target.value);
    const lbl = document.getElementById('tryOnScaleLabel');
    if (lbl) lbl.textContent = `${scalePct}%`;
    applyOverlayTransform();
  });

  document.getElementById('tryOnOpacityInput')?.addEventListener('input', (e) => {
    opacityPct = Number(e.target.value);
    const lbl = document.getElementById('tryOnOpacityLabel');
    if (lbl) lbl.textContent = `${opacityPct}%`;
    applyOverlayTransform();
  });

  document.getElementById('toggleBlendBtn')?.addEventListener('click', (e) => {
    isMultiply = !isMultiply;
    e.currentTarget.textContent = isMultiply ? 'Mode: Multiply' : 'Mode: Normal';
    applyOverlayTransform();
  });

  document.getElementById('flipMirrorBtn')?.addEventListener('click', () => {
    isMirrored = !isMirrored;
    if (videoEl) videoEl.style.transform = isMirrored ? 'scaleX(-1)' : 'scaleX(1)';
  });

  document.getElementById('switchFacingBtn')?.addEventListener('click', () => {
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    isMirrored = facingMode === 'user';
    startCamera();
  });

  document.getElementById('resetTryOnFitBtn')?.addEventListener('click', () => {
    posX = 50;
    posY = 52;
    scalePct = 55;
    opacityPct = 92;
    const scaleInput = document.getElementById('tryOnScaleInput');
    const opacityInput = document.getElementById('tryOnOpacityInput');
    const scaleLbl = document.getElementById('tryOnScaleLabel');
    const opacityLbl = document.getElementById('tryOnOpacityLabel');
    if (scaleInput) scaleInput.value = '55';
    if (opacityInput) opacityInput.value = '92';
    if (scaleLbl) scaleLbl.textContent = '55%';
    if (opacityLbl) opacityLbl.textContent = '92%';
    applyOverlayTransform();
  });

  document.getElementById('captureSnapshotBtn')?.addEventListener('click', () => {
    if (!videoEl || !videoEl.videoWidth) {
      showToast('Camera is not active yet', 'error');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = videoEl.videoWidth;
    canvas.height = videoEl.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    if (isMirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    if (overlayEl && !overlayEl.classList.contains('hidden') && overlayEl.complete && overlayEl.naturalWidth) {
      const drawW = (scalePct / 100) * canvas.width;
      const drawH = drawW * (overlayEl.naturalHeight / overlayEl.naturalWidth);
      const centerX = (posX / 100) * canvas.width;
      const centerY = (posY / 100) * canvas.height;
      ctx.save();
      ctx.globalAlpha = opacityPct / 100;
      if (isMultiply) ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(overlayEl, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
      ctx.restore();
    }

    const link = document.createElement('a');
    link.download = `stylemate-tryon-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('Try-on snapshot saved!', 'photo_camera');
  });
}
