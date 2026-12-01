import { escapeHtml, safeImg } from '../ui.js';

const SUGGESTIONS = [
  'What should I wear for a college farewell?',
  'Suggest an outfit with my blue shirt.',
  'Give me a formal outfit under my budget.'
];

export function renderStylistView(state) {
  const initials = (state.user?.name || 'E')[0].toUpperCase();

  return `
    <div class="max-w-3xl mx-auto w-full px-5 md:px-8 pt-4 pb-8 flex flex-col gap-4 animate-atelier-in min-h-[calc(100vh-8rem)]">
      <!-- Stylist Header -->
      <div class="flex items-center justify-between py-2.5 px-4 bg-surface-container-low rounded-2xl shadow-atelier-sm atelier-border">
        <div class="flex items-center gap-3">
          <div class="relative">
            <div class="w-11 h-11 rounded-full bg-on-surface text-surface flex items-center justify-center font-display-editorial text-[18px] font-semibold shadow-sm">
              M
            </div>
            <span class="absolute bottom-0 right-0 w-3 h-3 bg-primary rounded-full ring-2 ring-surface"></span>
          </div>
          <div class="flex flex-col">
            <div class="flex items-center gap-1.5">
              <span class="font-display-editorial text-[20px] font-semibold text-on-surface leading-tight">Mate AI</span>
              <span class="material-symbols-outlined text-[15px] text-primary filled">verified</span>
            </div>
            <span class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Wardrobe-Grounded Stylist • ${state.wardrobe.length} items indexed</span>
          </div>
        </div>
        <button data-action="open-context" class="w-9 h-9 flex items-center justify-center rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high transition-colors" title="Weather location">
          <span class="material-symbols-outlined text-[20px]">tune</span>
        </button>
      </div>

      <!-- Chat Stream -->
      <div id="chatStream" class="flex-1 flex flex-col gap-5 pb-2">
        ${state.chatMessages
          .map((msg) => {
            if (msg.sender === 'user') {
              return `
                <div class="flex items-start gap-2 max-w-[85%] self-end flex-row-reverse">
                  <div class="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center text-[11px] font-bold flex-shrink-0 mt-1">${escapeHtml(initials)}</div>
                  <div class="flex flex-col items-end gap-1">
                    <div class="bg-primary text-on-primary p-4 rounded-2xl rounded-tr-sm shadow-sm">
                      <p class="text-[15px] leading-relaxed">${escapeHtml(msg.text)}</p>
                    </div>
                    <span class="text-[10px] font-bold text-tertiary mr-2">${escapeHtml(msg.time)}</span>
                  </div>
                </div>
              `;
            }

            const outfit = msg.outfit;
            const isFav = outfit && state.favourites.some((f) => f.outfit_id === outfit.outfit_id);

            return `
              <div class="flex items-start gap-2.5 max-w-[96%] md:max-w-[90%] self-start w-full">
                <div class="w-8 h-8 rounded-full bg-on-surface text-surface flex items-center justify-center font-display-editorial text-[13px] font-semibold flex-shrink-0 mt-1 shadow-sm">M</div>
                <div class="flex flex-col gap-2.5 w-full min-w-0">
                  <div class="bg-surface-container-low text-on-surface p-4 rounded-2xl rounded-tl-sm shadow-sm relative atelier-border">
                    <div class="absolute -left-0.5 top-3.5 w-1 h-6 bg-primary rounded-full"></div>
                    <p class="text-[15px] leading-relaxed">${escapeHtml(msg.text)}</p>
                  </div>

                  ${
                    outfit
                      ? `
                    <div class="bg-surface-container-lowest rounded-2xl p-4 shadow-atelier-lg atelier-border flex flex-col gap-3.5">
                      <div class="flex items-center justify-between gap-2">
                        <div class="flex flex-col min-w-0">
                          <span class="text-[10px] font-bold uppercase tracking-wider text-primary">${escapeHtml(outfit.occasion)} • Real Wardrobe Match</span>
                          <span class="font-display-editorial text-[20px] font-semibold text-on-surface leading-snug">${escapeHtml(outfit.title)}</span>
                        </div>
                        <div class="flex items-center gap-1.5 bg-secondary-container text-on-secondary-container px-3 py-1 rounded-full flex-shrink-0">
                          <span class="material-symbols-outlined text-[16px] text-secondary">auto_awesome</span>
                          <span class="font-display-editorial text-[18px] font-semibold leading-none">${Math.round(outfit.compatibility_score)}%</span>
                        </div>
                      </div>

                      <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 rounded-xl bg-surface-container-low p-2">
                        ${outfit.items
                          .map(
                            (piece) => `
                          <div class="relative bg-surface-container-high rounded-lg overflow-hidden h-32 flex flex-col justify-end p-2">
                            ${safeImg(piece.image_path, piece.name, 'absolute inset-0 w-full h-full object-cover', piece.name)}
                            <div class="relative z-10 bg-inverse-surface/85 backdrop-blur-sm px-2 py-1 rounded flex items-center justify-between gap-1">
                              <span class="text-[10px] font-bold text-inverse-on-surface truncate">${escapeHtml(piece.name)}</span>
                              <span class="text-[9px] font-bold text-primary-fixed-dim flex-shrink-0">${escapeHtml(piece.category)}</span>
                            </div>
                          </div>
                        `
                          )
                          .join('')}
                      </div>

                      <div class="flex items-center gap-2">
                        <button data-action="toggle-favourite" data-id="${outfit.outfit_id}" class="flex-1 h-10 ${
                          isFav ? 'bg-secondary-container text-on-secondary-container' : 'bg-on-surface hover:bg-primary text-surface'
                        } rounded-xl flex items-center justify-center gap-1.5 text-[12px] font-semibold transition-colors">
                          <span class="material-symbols-outlined text-[16px] ${isFav ? 'filled text-error' : ''}">${isFav ? 'favorite' : 'favorite_border'}</span>
                          <span>${isFav ? 'Saved to Favourites' : 'Save Favourite'}</span>
                        </button>
                        <button data-action="open-canvas" data-id="${outfit.outfit_id}" class="h-10 px-4 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-xl text-[12px] font-semibold flex items-center gap-1.5">
                          <span class="material-symbols-outlined text-[16px] text-primary">layers</span>
                          <span>Canvas</span>
                        </button>
                      </div>
                    </div>
                  `
                      : ''
                  }

                  <span class="text-[10px] font-bold text-tertiary ml-2">${escapeHtml(msg.time)}</span>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>

      <!-- Suggested Prompts -->
      <div class="flex flex-col gap-2 pt-2">
        <div class="flex items-center gap-1.5 px-1">
          <span class="material-symbols-outlined text-[15px] text-primary filled">auto_awesome</span>
          <span class="text-[10px] font-bold uppercase tracking-wider text-on-surface-variant">Try Asking</span>
        </div>
        <div class="flex md:flex-wrap items-center gap-2 overflow-x-auto md:overflow-visible pb-1 no-scrollbar">
          ${SUGGESTIONS.map(
            (prompt) => `
            <button data-action="use-prompt" data-prompt="${escapeHtml(prompt)}" class="flex-shrink-0 px-3.5 py-2 rounded-full bg-surface-container text-on-surface hover:bg-surface-container-high active:scale-95 transition-all text-left atelier-border">
              <span class="text-[12px] font-semibold">${escapeHtml(prompt)}</span>
            </button>
          `
          ).join('')}
        </div>
      </div>

      <!-- Input Console -->
      <div class="sticky bottom-20 md:bottom-4 z-20 bg-surface-container-lowest rounded-2xl p-2 shadow-atelier-lg atelier-border">
        <form id="stylistChatForm" class="flex items-center gap-2">
          <div class="relative flex-1 min-w-0">
            <input id="stylistChatInput" class="w-full h-11 pl-3.5 pr-4 bg-surface-container-low text-on-surface placeholder:text-outline text-[15px] rounded-xl focus:outline-none focus:ring-1 focus:ring-primary transition-all" placeholder="Ask your AI Stylist (uses your actual wardrobe)..." type="text" />
          </div>
          <button id="stylistSendBtn" class="w-11 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary flex items-center justify-center transition-all active:scale-95 flex-shrink-0 shadow-sm" type="submit" title="Send message">
            <span class="material-symbols-outlined text-[20px]">arrow_upward</span>
          </button>
        </form>
      </div>
    </div>
  `;
}
