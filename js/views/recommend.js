import { escapeHtml, safeImg } from '../ui.js';

export const OCCASIONS = [
  'College',
  'Office',
  'Interview',
  'Wedding',
  'Party',
  'Travel',
  'Casual',
  'Festivals'
];

export const STYLES = ['minimalist', 'old money', 'smart casual', 'formal', 'casual', 'elegant'];

export function renderRecommendView(state) {
  const weather = state.weather;
  const outfits = state.recommendations || [];

  return `
    <div class="max-w-[1440px] mx-auto w-full px-5 md:px-8 pt-4 pb-16 flex flex-col gap-6 animate-atelier-in">
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <!-- Left Studio Controls Column (4 cols) -->
        <aside class="lg:col-span-4 lg:sticky lg:top-24 flex flex-col gap-5">
          <!-- Weather Card -->
          <section class="relative overflow-hidden rounded-2xl bg-surface-container p-4 shadow-atelier-sm atelier-border">
            <div class="flex items-center justify-between gap-2">
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center flex-shrink-0 text-on-secondary-container">
                  <span class="material-symbols-outlined text-[20px]">${weather?.is_rain ? 'rainy' : 'partly_cloudy_day'}</span>
                </div>
                <div class="flex flex-col min-w-0">
                  <div class="flex items-center gap-1.5">
                    <span class="font-display-editorial text-[20px] font-semibold text-on-surface truncate">${escapeHtml(weather?.location || state.profile?.default_location || 'Location')}</span>
                    <span class="w-1 h-1 rounded-full bg-outline"></span>
                    <span class="text-[12px] font-semibold text-primary">${weather ? `${Math.round(weather.temperature_c)}°C` : '--'}</span>
                  </div>
                  <p class="text-[13px] text-on-surface-variant truncate">${escapeHtml(weather?.condition || 'Weather unavailable')}</p>
                </div>
              </div>
              <button data-action="open-context" class="w-8 h-8 rounded-full bg-surface flex items-center justify-center text-on-surface-variant hover:text-primary shadow-sm" title="Change location">
                <span class="material-symbols-outlined text-[18px]">tune</span>
              </button>
            </div>
            <div class="grid grid-cols-3 gap-2 mt-3 pt-1">
              <div class="bg-surface-container-low rounded-xl p-2.5 text-center">
                <span class="text-[10px] font-bold text-tertiary block uppercase tracking-wider">Rain</span>
                <span class="text-[12px] text-on-surface font-semibold mt-0.5 block">${weather ? (weather.is_rain ? 'Yes' : 'Dry') : '--'}</span>
              </div>
              <div class="bg-surface-container-low rounded-xl p-2.5 text-center">
                <span class="text-[10px] font-bold text-tertiary block uppercase tracking-wider">Wind</span>
                <span class="text-[12px] text-on-surface font-semibold mt-0.5 block">${weather ? `${weather.wind_kmh} km/h` : '--'}</span>
              </div>
              <div class="bg-surface-container-low rounded-xl p-2.5 text-center">
                <span class="text-[10px] font-bold text-tertiary block uppercase tracking-wider">Humidity</span>
                <span class="text-[12px] text-primary font-semibold mt-0.5 block">${weather ? `${weather.humidity}%` : '--'}</span>
              </div>
            </div>
            ${
              weather?.clothing_advice
                ? `<p class="mt-2.5 text-[11px] text-on-surface-variant leading-snug">${escapeHtml(weather.clothing_advice)} <span class="text-tertiary font-semibold">(${weather.is_fallback ? 'Fallback' : escapeHtml(weather.source)})</span></p>`
                : ''
            }
          </section>

          <!-- Studio Controls -->
          <section class="rounded-2xl bg-surface-container-low p-4 md:p-5 flex flex-col gap-5 shadow-atelier-sm atelier-border">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Select Occasion</span>
                <span class="text-[10px] font-bold text-tertiary">Step 1 of 2</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${OCCASIONS.map((occ) => {
                  const active = state.selectedOccasion === occ;
                  return `
                    <button data-action="select-occasion" data-occasion="${occ}" class="px-3.5 py-2 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all ${
                      active
                        ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                        : 'bg-surface-container-high text-on-surface hover:bg-surface-dim'
                    }">
                      ${occ}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between">
                <span class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Style Preference</span>
                <span class="text-[10px] font-bold text-tertiary">Step 2 of 2</span>
              </div>
              <div class="flex flex-wrap gap-2">
                ${STYLES.map((st) => {
                  const active = state.selectedStyle === st;
                  return `
                    <button data-action="select-rec-style" data-style="${st}" class="px-3.5 py-1.5 rounded-full text-[12px] font-semibold capitalize whitespace-nowrap transition-all ${
                      active
                        ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                        : 'bg-surface-container-high text-on-surface hover:bg-surface-dim'
                    }">
                      ${st}
                    </button>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Max Outfit Budget (Optional)</label>
              <input id="recBudgetInput" type="number" min="0" value="${escapeHtml(state.maxBudget)}" placeholder="Default: $${state.profile?.budget || 800}" class="h-10 px-3 rounded-xl bg-surface border border-outline-variant/60 text-[13px] focus:border-primary focus:outline-none" />
            </div>

            <button id="generateOutfitsBtn" data-action="generate-outfits" class="relative w-full bg-on-surface hover:bg-primary text-surface py-3.5 px-6 rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.99] transition-all">
              <span class="material-symbols-outlined text-[20px] text-primary-fixed-dim filled">auto_awesome</span>
              <span class="text-[14px] font-semibold tracking-wide">Generate Top 5 AI Outfits</span>
            </button>
          </section>
        </aside>

        <!-- Right Outfits Feed (8 cols) -->
        <div class="lg:col-span-8 flex flex-col gap-5">
          <div class="flex items-baseline justify-between">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">AI Scoring Engine • ${escapeHtml(state.selectedOccasion)}</span>
              <h2 class="font-display-editorial text-[24px] md:text-[28px] font-medium text-on-surface">Top Combinations</h2>
            </div>
            <span class="text-[13px] text-on-surface-variant font-medium">${outfits.length} Looks</span>
          </div>

          ${
            outfits.length === 0
              ? `
            <div class="rounded-2xl bg-surface-container-low p-10 text-center flex flex-col items-center gap-3 atelier-border">
              <span class="material-symbols-outlined text-[34px] text-primary">style</span>
              <h3 class="font-display-editorial text-[20px] text-on-surface">No generated outfits yet</h3>
              <p class="text-[13px] text-on-surface-variant max-w-md">Choose an occasion and click "Generate Top 5 AI Outfits" to score combinations from your live wardrobe.</p>
            </div>
          `
              : `
            <div id="outfitFeedGrid" class="grid grid-cols-1 md:grid-cols-2 gap-5">
              ${outfits
                .map((outfit) => {
                  const isFav = state.favourites.some((f) => f.outfit_id === outfit.outfit_id);
                  const fb = state.feedbackByOutfitId[outfit.outfit_id];
                  const isExpanded = (state.expandedOutfitIds || []).includes(outfit.outfit_id);
                  const bd = outfit.score_breakdown || {};
                  return `
                    <article class="bg-surface-container-lowest rounded-2xl overflow-hidden shadow-atelier-sm atelier-border flex flex-col transition-all duration-300 hover:shadow-atelier-lg">
                      <!-- Garment Collage Showcase -->
                      <div class="relative w-full aspect-[4/3] bg-surface-container overflow-hidden p-2.5 grid ${
                        outfit.items.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
                      } gap-2">
                        ${outfit.items
                          .slice(0, 3)
                          .map(
                            (piece) => `
                          <div class="relative rounded-xl overflow-hidden bg-surface-container-high h-full">
                            ${safeImg(piece.image_path, piece.name, 'w-full h-full object-cover', piece.name)}
                            <span class="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-inverse-surface/80 text-inverse-on-surface text-[9px] font-bold">${escapeHtml(piece.category)}</span>
                          </div>
                        `
                          )
                          .join('')}

                        <div class="absolute top-3 left-3 flex items-center gap-1.5 bg-surface/92 backdrop-blur-md px-3 py-1 rounded-full shadow-sm">
                          <span class="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                          <span class="text-[10px] uppercase font-bold tracking-wider text-on-surface">${Math.round(outfit.compatibility_score)} / 100</span>
                        </div>

                        <button data-action="open-canvas" data-id="${outfit.outfit_id}" class="absolute top-3 right-3 bg-surface/92 hover:bg-surface backdrop-blur-md px-3 py-1 rounded-full shadow-sm flex items-center gap-1 text-on-surface active:scale-95 transition-all">
                          <span class="material-symbols-outlined text-[15px] text-primary">layers</span>
                          <span class="text-[10px] font-bold tracking-wide">Try in Canvas</span>
                        </button>
                      </div>

                      <!-- Metadata -->
                      <div class="p-4 flex flex-col gap-3.5 flex-1 justify-between">
                        <div class="flex flex-col gap-3">
                          <div>
                            <div class="flex items-center justify-between gap-2">
                              <h3 class="font-display-editorial text-[20px] font-semibold text-on-surface leading-tight">${escapeHtml(outfit.title)}</h3>
                              <span class="text-[12px] text-primary font-semibold flex-shrink-0">$${Math.round(outfit.estimated_total_price)}</span>
                            </div>
                            <p class="mt-1.5 text-[13px] text-on-surface-variant leading-relaxed">${escapeHtml(outfit.reason)}</p>
                          </div>

                          <div class="flex flex-wrap gap-1.5">
                            ${outfit.items
                              .map(
                                (piece) => `
                              <span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-[10px] font-bold text-on-surface">
                                <span class="material-symbols-outlined text-[13px] text-primary">checkroom</span>
                                ${escapeHtml(piece.name)}
                              </span>
                            `
                              )
                              .join('')}
                          </div>

                          <!-- 6-Factor AI Breakdown Accordion -->
                          <div class="bg-surface-container-low rounded-xl overflow-hidden atelier-border">
                            <button data-action="toggle-accordion" data-id="${outfit.outfit_id}" aria-expanded="${isExpanded ? 'true' : 'false'}" class="w-full px-3.5 py-3 flex items-center justify-between text-left hover:bg-surface-container/60 transition-colors">
                              <div class="flex items-center gap-2">
                                <span class="material-symbols-outlined text-primary text-[18px]">psychology_alt</span>
                                <span class="text-[12px] font-semibold text-on-surface">Why this works (6 Factors)</span>
                              </div>
                              <div class="flex items-center gap-1.5">
                                <span class="text-[10px] text-primary font-bold tracking-wide">${outfit.compatibility_score.toFixed(1)}%</span>
                                <span class="material-symbols-outlined accordion-chevron text-[18px] text-on-surface-variant transition-transform duration-200" style="transform:${isExpanded ? 'rotate(180deg)' : 'rotate(0deg)'}">expand_more</span>
                              </div>
                            </button>
                            <div class="accordion-content ${isExpanded ? '' : 'hidden'} px-3.5 pb-3.5 pt-1 space-y-2">
                              ${[
                                ['Colour Compatibility (30%)', bd.colour_compatibility],
                                ['Occasion Suitability (25%)', bd.occasion_suitability],
                                ['Weather Suitability (15%)', bd.weather_suitability],
                                ['Personal Preference (15%)', bd.personal_preference],
                                ['Style Compatibility (10%)', bd.style_compatibility],
                                ['Usage Frequency (5%)', bd.usage_frequency]
                              ]
                                .map(
                                  ([label, val]) => `
                                <div class="space-y-1">
                                  <div class="flex justify-between text-[10px] font-bold">
                                    <span class="text-on-surface-variant">${label}</span>
                                    <span class="text-on-surface">${val ?? 0} / 100</span>
                                  </div>
                                  <div class="w-full bg-surface-container-high h-1.5 rounded-full overflow-hidden">
                                    <div class="bg-primary h-full rounded-full" style="width:${Math.min(100, val ?? 0)}%"></div>
                                  </div>
                                </div>
                              `
                                )
                                .join('')}
                              <p class="text-[11px] text-tertiary pt-1">${escapeHtml(outfit.occasion_suitability)} • ${escapeHtml(outfit.weather_suitability)}</p>
                            </div>
                          </div>
                        </div>

                        <!-- Actions -->
                        <div class="flex items-center justify-between pt-1">
                          <div class="flex items-center gap-1">
                            <button data-action="feedback-outfit" data-liked="true" data-id="${outfit.outfit_id}" aria-label="Like outfit" class="w-9 h-9 rounded-full bg-surface hover:bg-surface-container flex items-center justify-center ${
                              fb === true ? 'text-primary' : 'text-on-surface-variant'
                            } active:scale-90 transition-all">
                              <span class="material-symbols-outlined text-[19px] ${fb === true ? 'filled' : ''}">thumb_up</span>
                            </button>
                            <button data-action="feedback-outfit" data-liked="false" data-id="${outfit.outfit_id}" aria-label="Dislike outfit" class="w-9 h-9 rounded-full bg-surface hover:bg-surface-container flex items-center justify-center ${
                              fb === false ? 'text-error' : 'text-on-surface-variant'
                            } active:scale-90 transition-all">
                              <span class="material-symbols-outlined text-[19px] ${fb === false ? 'filled' : ''}">thumb_down</span>
                            </button>
                          </div>
                          <button data-action="toggle-favourite" data-id="${outfit.outfit_id}" class="px-4 py-2 rounded-xl ${
                            isFav
                              ? 'bg-secondary-container text-on-secondary-container'
                              : 'bg-surface-container-high hover:bg-surface-dim text-on-surface'
                          } flex items-center gap-1.5 transition-colors">
                            <span class="material-symbols-outlined text-[17px] ${isFav ? 'text-error filled' : 'text-primary'}">${isFav ? 'favorite' : 'favorite_border'}</span>
                            <span class="text-[12px] font-semibold">${isFav ? 'Favourited' : 'Save Favourite'}</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  `;
                })
                .join('')}
            </div>
          `
          }
        </div>
      </div>
    </div>
  `;
}
