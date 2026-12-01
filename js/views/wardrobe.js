import { escapeHtml, safeImg } from '../ui.js';

export const WARDROBE_CATEGORIES = [
  'all',
  'T-shirt',
  'Shirt',
  'Jeans',
  'Trousers',
  'Shorts',
  'Jacket',
  'Hoodie',
  'Dress',
  'Skirt',
  'Shoes',
  'Accessories'
];

export const PALETTE_SWATCHES = [
  { id: 'camel', hex: '#B28A62', label: 'Camel' },
  { id: 'black', hex: '#1C1917', label: 'Black' },
  { id: 'beige', hex: '#D2BEA5', label: 'Beige / Cream' },
  { id: 'white', hex: '#FFFFFF', label: 'White' },
  { id: 'blue', hex: '#3E72B2', label: 'Blue / Navy' },
  { id: 'olive', hex: '#68724E', label: 'Olive' },
  { id: 'burgundy', hex: '#762230', label: 'Burgundy' }
];

export function getFilteredWardrobe(state) {
  const q = state.wardrobeSearch.trim().toLowerCase();
  let items = state.wardrobe.filter((item) => {
    const matchCat = state.wardrobeCategory === 'all' || item.category === state.wardrobeCategory;
    const col = item.colour.toLowerCase();
    let matchColor = true;
    if (state.wardrobeColor) {
      if (state.wardrobeColor === 'beige') {
        matchColor = col === 'beige' || col === 'cream';
      } else if (state.wardrobeColor === 'blue') {
        matchColor = col === 'blue' || col === 'navy' || col === 'sky blue';
      } else {
        matchColor = col === state.wardrobeColor;
      }
    }
    const matchQ =
      !q ||
      item.name.toLowerCase().includes(q) ||
      item.colour.toLowerCase().includes(q) ||
      item.category.toLowerCase().includes(q) ||
      item.pattern.toLowerCase().includes(q) ||
      item.style.toLowerCase().includes(q);
    return matchCat && matchColor && matchQ;
  });

  if (state.wardrobeSort === 'most-worn') {
    items = [...items].sort((a, b) => b.usage_count - a.usage_count);
  } else if (state.wardrobeSort === 'least-worn') {
    items = [...items].sort((a, b) => a.usage_count - b.usage_count);
  } else if (state.wardrobeSort === 'confidence') {
    items = [...items].sort((a, b) => b.classification_confidence - a.classification_confidence);
  }
  return items;
}

export function renderWardrobeView(state) {
  const filtered = getFilteredWardrobe(state);
  const underused = state.wardrobeAudit?.underused_items || [];
  const sortLabels = {
    recents: 'Recents',
    'most-worn': 'Most Worn',
    'least-worn': 'Least Worn',
    confidence: 'AI Confidence'
  };

  return `
    <div class="max-w-[1440px] mx-auto w-full px-5 md:px-8 pt-4 pb-16 flex flex-col gap-4 animate-atelier-in">
      <!-- Search & Upload Toolbar -->
      <div class="flex flex-col gap-3">
        <div class="flex items-center gap-2.5">
          <div class="relative flex-1 flex items-center bg-surface-container rounded-full px-4 py-2.5 shadow-sm atelier-border focus-within:border-primary transition-colors">
            <span class="material-symbols-outlined text-tertiary text-[20px] mr-2">search</span>
            <input id="wardrobeSearchInput" value="${escapeHtml(state.wardrobeSearch)}" class="bg-transparent w-full text-on-surface placeholder:text-on-surface-variant text-[13px] focus:outline-none" placeholder="Search closet (e.g. blue shirt, camel, solid...)" type="text" />
            ${
              state.wardrobeSearch
                ? `<button data-action="clear-wardrobe-search" class="p-1 text-tertiary hover:text-on-surface"><span class="material-symbols-outlined text-[16px]">close</span></button>`
                : `<button data-action="cycle-wardrobe-sort" class="flex items-center justify-center p-1 rounded-full text-on-surface-variant hover:text-primary transition-colors" title="Sort wardrobe"><span class="material-symbols-outlined text-[18px]">tune</span></button>`
            }
          </div>
          <button data-action="open-camera-tryon" class="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold shadow-sm atelier-border active:scale-95 transition-all flex-shrink-0" title="Virtual Camera Mirror">
            <span class="material-symbols-outlined text-[18px] text-primary">videocam</span>
            <span class="hidden sm:inline">Live Mirror</span>
          </button>
          <button data-action="open-add-garment" class="flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-primary hover:bg-primary-container text-on-primary text-[12px] font-semibold shadow-sm active:scale-95 transition-all flex-shrink-0">
            <span class="material-symbols-outlined text-[18px]">add_a_photo</span>
            <span>Upload</span>
          </button>
        </div>

        <!-- Category & Colour Bar -->
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
          <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            ${WARDROBE_CATEGORIES.map((cat) => {
              const active = state.wardrobeCategory === cat;
              const count =
                cat === 'all'
                  ? state.wardrobe.length
                  : state.wardrobe.filter((w) => w.category === cat).length;
              return `
                <button data-action="filter-category" data-cat="${cat}" class="flex-shrink-0 px-3.5 py-1.5 rounded-full text-[11px] font-bold tracking-wide transition-all ${
                  active
                    ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                    : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'
                }">
                  ${cat === 'all' ? 'All' : cat} <span class="opacity-70 ml-0.5">${count}</span>
                </button>
              `;
            }).join('')}
          </div>

          <div class="flex items-center justify-between gap-4 bg-surface-container-low px-3.5 py-2 rounded-xl atelier-border">
            <div class="flex items-center gap-2">
              <span class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant mr-1">Palette</span>
              ${PALETTE_SWATCHES.map((sw) => {
                const selected = state.wardrobeColor === sw.id;
                return `
                  <button data-action="filter-color" data-color="${sw.id}" title="${sw.label}" style="background-color:${sw.hex}" class="w-5 h-5 rounded-full shadow-sm transition-transform border border-outline-variant/40 ${
                    selected ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface scale-110' : 'hover:scale-110'
                  }"></button>
                `;
              }).join('')}
            </div>
            <button data-action="reset-wardrobe-filters" class="text-[11px] font-bold text-primary hover:underline">Reset</button>
          </div>
        </div>
      </div>

      <!-- Status Header -->
      <div class="flex items-center justify-between pt-1">
        <div class="flex items-baseline gap-2">
          <h2 class="font-display-editorial text-[22px] font-semibold text-on-surface">Curated Vault</h2>
          <span class="text-[12px] font-semibold text-tertiary">${filtered.length} of ${state.wardrobe.length} items</span>
        </div>
        <button data-action="cycle-wardrobe-sort" class="flex items-center gap-1 bg-surface-container hover:bg-surface-container-high px-3 py-1.5 rounded-full transition-colors atelier-border">
          <span class="text-[11px] font-semibold text-on-surface-variant">Sorted by: ${sortLabels[state.wardrobeSort]}</span>
          <span class="material-symbols-outlined text-[15px] text-tertiary">expand_more</span>
        </button>
      </div>

      <!-- Grid -->
      ${
        filtered.length === 0
          ? `
        <div class="rounded-2xl bg-surface-container-low p-10 text-center flex flex-col items-center gap-3 atelier-border">
          <span class="material-symbols-outlined text-[34px] text-primary">checkroom</span>
          <p class="font-display-editorial text-[20px] text-on-surface">${state.wardrobe.length === 0 ? 'Your digital wardrobe is empty' : 'No garments match this filter'}</p>
          <p class="text-[13px] text-on-surface-variant max-w-md">${state.wardrobe.length === 0 ? 'Upload a garment image to run OpenCV & Scikit-learn colour and category analysis.' : 'Try clearing the palette swatch or category filter.'}</p>
          <div class="flex items-center gap-2 mt-1">
            ${state.wardrobe.length > 0 ? '<button data-action="reset-wardrobe-filters" class="px-4 py-2 rounded-full bg-surface-container-high text-on-surface text-[12px] font-semibold">Reset Filters</button>' : ''}
            <button data-action="open-add-garment" class="px-4 py-2 rounded-full bg-on-surface text-surface text-[12px] font-semibold">Upload Garment</button>
          </div>
        </div>
      `
          : `
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 md:gap-5">
          ${filtered
            .map(
              (item) => `
            <div class="group relative flex flex-col bg-surface-container rounded-2xl overflow-hidden shadow-atelier-sm hover:shadow-atelier-lg transition-all atelier-border ${!item.is_available ? 'opacity-65' : ''}">
              <div class="relative w-full aspect-[4/5] bg-surface-container-high overflow-hidden cursor-pointer" data-action="open-garment" data-id="${item.id}">
                ${safeImg(item.image_path, item.name, 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-500', item.name)}
                <div class="absolute top-2.5 left-2.5 flex items-center gap-1 px-2.5 py-0.5 rounded-full ${
                  item.is_available ? 'bg-surface/92 text-on-surface' : 'bg-error-container text-on-error-container'
                } backdrop-blur-sm shadow-sm">
                  <span class="material-symbols-outlined text-[12px] ${item.is_available ? 'text-primary' : 'text-error'}">${item.is_available ? 'auto_awesome' : 'block'}</span>
                  <span class="text-[10px] font-bold">${item.is_available ? `${Math.round(item.classification_confidence * 100)}% AI` : 'Unavailable'}</span>
                </div>

                <button data-action="toggle-garment-menu" data-id="${item.id}" aria-label="Item options" class="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-surface/90 backdrop-blur-sm text-on-surface flex items-center justify-center shadow-sm active:scale-90 transition-transform hover:bg-surface">
                  <span class="material-symbols-outlined text-[16px]">more_vert</span>
                </button>
              </div>

              <div class="p-3.5 flex flex-col justify-between flex-1">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-tertiary">${escapeHtml(item.category)} • ${escapeHtml(item.season)}</span>
                  <h3 class="font-display-editorial text-[16px] font-semibold leading-snug text-on-surface mt-0.5 truncate">${escapeHtml(item.name)}</h3>
                  <p class="text-[13px] text-on-surface-variant truncate capitalize">${escapeHtml(item.colour)} • ${escapeHtml(item.pattern)}</p>
                </div>
                <div class="mt-3 pt-2 border-t border-outline-variant/25 flex items-center justify-between gap-1">
                  <div class="flex items-center gap-1 text-on-surface-variant">
                    <span class="material-symbols-outlined text-[14px] text-primary">repeat</span>
                    <span class="text-[10px] font-bold">${item.usage_count} wears</span>
                  </div>
                  <span class="px-1.5 py-0.5 rounded bg-surface-container-high text-tertiary font-bold text-[9px] uppercase tracking-wider truncate">${escapeHtml(item.style)}</span>
                </div>
              </div>

              <!-- Dropdown Menu -->
              <div id="garment-menu-${item.id}" class="garment-dropdown hidden absolute top-11 right-2.5 z-20 w-44 bg-surface-container-lowest rounded-xl shadow-atelier-lg py-1.5 flex-col atelier-border">
                <button data-action="pair-garment" data-id="${item.id}" class="flex items-center gap-2 px-3 py-2 text-left text-on-surface hover:bg-surface-container text-[11px] font-semibold w-full">
                  <span class="material-symbols-outlined text-[16px] text-primary">auto_fix_high</span>Pair with Mate AI
                </button>
                <button data-action="log-garment-wear" data-id="${item.id}" class="flex items-center gap-2 px-3 py-2 text-left text-on-surface hover:bg-surface-container text-[11px] font-semibold w-full">
                  <span class="material-symbols-outlined text-[16px] text-secondary">check_circle</span>Log Wear
                </button>
                <button data-action="toggle-garment-avail" data-id="${item.id}" class="flex items-center gap-2 px-3 py-2 text-left text-on-surface hover:bg-surface-container text-[11px] font-semibold w-full">
                  <span class="material-symbols-outlined text-[16px] text-tertiary">${item.is_available ? 'visibility_off' : 'visibility'}</span>${item.is_available ? 'Mark Unavailable' : 'Mark Available'}
                </button>
                <button data-action="open-edit-garment" data-id="${item.id}" class="flex items-center gap-2 px-3 py-2 text-left text-on-surface hover:bg-surface-container text-[11px] font-semibold w-full">
                  <span class="material-symbols-outlined text-[16px] text-tertiary">edit</span>Edit Details
                </button>
                <button data-action="remove-garment" data-id="${item.id}" class="flex items-center gap-2 px-3 py-2 text-left text-error hover:bg-error-container/40 text-[11px] font-semibold w-full">
                  <span class="material-symbols-outlined text-[16px] text-error">delete_outline</span>Remove
                </button>
              </div>
            </div>
          `
            )
            .join('')}
        </div>
      `
      }

      <!-- Wardrobe Intelligence Pill -->
      <div class="mt-2 p-4 rounded-2xl bg-surface-container-low flex items-start sm:items-center justify-between gap-4 shadow-atelier-sm atelier-border">
        <div class="flex items-start gap-3">
          <div class="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center flex-shrink-0 mt-0.5">
            <span class="material-symbols-outlined text-[18px]">psychology</span>
          </div>
          <div>
            <div class="flex items-center gap-3">
              <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Wardrobe Intelligence</span>
              <span class="text-[10px] font-bold text-tertiary">${underused.length} underused</span>
            </div>
            <p class="text-[13px] text-on-surface-variant mt-0.5">
              ${escapeHtml(state.wardrobeAudit?.suggested_combinations_note || 'Upload items to track rotation and spot underused pieces.')}
            </p>
          </div>
        </div>
        <button data-action="open-audit" class="hidden sm:inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-on-surface text-surface text-[11px] font-semibold flex-shrink-0 hover:bg-primary transition-colors">
          <span>View Audit</span>
          <span class="material-symbols-outlined text-[15px]">arrow_forward</span>
        </button>
      </div>

      <!-- Floating Upload Trigger -->
      <div class="fixed bottom-20 md:bottom-8 right-5 md:right-8 z-40">
        <button data-action="open-add-garment" aria-label="Upload Garment" class="w-14 h-14 rounded-full bg-inverse-surface hover:bg-primary text-inverse-on-surface flex items-center justify-center shadow-atelier-lg active:scale-90 transition-all">
          <span class="material-symbols-outlined text-[28px]">add</span>
        </button>
      </div>
    </div>
  `;
}
