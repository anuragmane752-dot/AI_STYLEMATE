import { escapeHtml, safeImg } from '../ui.js';

export function renderPlannerView(state) {
  const plans = state.weeklyPlans || [];
  const activePlan =
    plans.find((p) => p.plan_date === state.selectedPlannerDate) || plans[0] || null;
  const favs = state.favourites || [];

  return `
    <div class="max-w-[1440px] mx-auto w-full px-5 md:px-8 pt-4 pb-16 flex flex-col gap-6 animate-atelier-in">
      <!-- Header -->
      <section class="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <span class="text-[11px] font-bold uppercase tracking-[0.08em] text-primary">7-Day Non-Repeating Schedule</span>
          <h1 class="font-display-editorial text-[28px] md:text-[36px] font-medium text-on-surface leading-tight">Weekly Lookbook Planner</h1>
        </div>
        <div class="flex items-center gap-2">
          <button data-action="generate-weekly-plan" class="px-4 py-2 rounded-full bg-on-surface hover:bg-primary text-surface text-[12px] font-semibold transition-colors flex items-center gap-1.5 shadow-sm">
            <span class="material-symbols-outlined text-[16px]">auto_awesome</span>
            <span>${plans.length ? 'Regenerate 7-Day Plan' : 'Generate 7-Day Plan'}</span>
          </button>
        </div>
      </section>

      ${
        plans.length === 0
          ? `
        <div class="rounded-2xl bg-surface-container-low p-10 text-center flex flex-col items-center gap-3 atelier-border">
          <span class="material-symbols-outlined text-[36px] text-primary">calendar_today</span>
          <h2 class="font-display-editorial text-[22px] text-on-surface">No Weekly Plan Generated Yet</h2>
          <p class="text-[13px] text-on-surface-variant max-w-md">Generate 7 consecutive days of outfit suggestions from your wardrobe without repeating identical combinations.</p>
          <button data-action="generate-weekly-plan" class="px-5 py-2.5 rounded-full bg-on-surface text-surface text-[12px] font-semibold">Generate 7-Day Plan</button>
        </div>
      `
          : `
        <!-- 7-Day Selector Strip -->
        <section class="grid grid-cols-7 gap-1.5 sm:gap-2.5">
          ${plans
            .map((p) => {
              const isSelected = activePlan && p.plan_date === activePlan.plan_date;
              const dateNum = p.plan_date.split('-')[2];
              return `
                <button data-action="select-planner-date" data-date="${p.plan_date}" class="flex flex-col items-center justify-between py-3 px-1.5 rounded-2xl transition-all atelier-border ${
                  isSelected
                    ? 'bg-on-surface text-surface shadow-atelier-sm'
                    : 'bg-surface-container-low hover:bg-surface-container text-on-surface'
                }">
                  <span class="text-[10px] font-bold uppercase tracking-wider ${isSelected ? 'text-secondary-fixed' : 'text-tertiary'}">${escapeHtml(p.day_name.slice(0, 3))}</span>
                  <span class="font-display-editorial text-[20px] font-semibold my-0.5">${escapeHtml(dateNum)}</span>
                  <span class="text-[10px] ${isSelected ? 'text-surface/80' : 'text-on-surface-variant'} hidden sm:block truncate max-w-full">${escapeHtml(p.occasion)}</span>
                </button>
              `;
            })
            .join('')}
        </section>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          <!-- Left: Active Day Look (7 cols) -->
          <section class="lg:col-span-7 flex flex-col gap-3">
            ${
              activePlan
                ? `
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-primary">${escapeHtml(activePlan.day_name)} • ${escapeHtml(activePlan.plan_date)}</span>
                  <h2 class="font-display-editorial text-[22px] font-semibold text-on-surface">${escapeHtml(activePlan.occasion)} Ensemble</h2>
                </div>
                <span class="px-3 py-1 rounded-full bg-surface-container text-[11px] font-bold text-on-surface">${Math.round(activePlan.outfit.compatibility_score)}% Match</span>
              </div>

              <div class="rounded-2xl bg-surface-container-lowest overflow-hidden shadow-atelier-sm atelier-border flex flex-col">
                <div class="grid grid-cols-3 gap-2 p-3 bg-surface-container-high h-56">
                  ${activePlan.outfit.items
                    .slice(0, 3)
                    .map(
                      (piece) => `
                    <div class="relative rounded-xl overflow-hidden bg-surface-container">
                      ${safeImg(piece.image_path, piece.name, 'w-full h-full object-cover', piece.name)}
                      <span class="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-inverse-surface/80 text-inverse-on-surface text-[9px] font-bold">${escapeHtml(piece.category)}</span>
                    </div>
                  `
                    )
                    .join('')}
                </div>
                <div class="p-5 flex flex-col gap-3">
                  <div class="flex items-baseline justify-between gap-2">
                    <h3 class="font-display-editorial text-[22px] font-semibold text-on-surface">${escapeHtml(activePlan.outfit.title)}</h3>
                    <span class="text-[12px] font-semibold text-primary">${escapeHtml(activePlan.outfit.weather_condition)}</span>
                  </div>
                  <p class="text-[13px] text-on-surface-variant leading-relaxed">${escapeHtml(activePlan.outfit.reason)}</p>
                  <div class="flex flex-wrap gap-1.5">
                    ${activePlan.outfit.items
                      .map((i) => `<span class="px-2.5 py-1 rounded-full bg-surface-container text-[10px] font-bold text-on-surface">${escapeHtml(i.name)}</span>`)
                      .join('')}
                  </div>
                  <div class="flex items-center gap-2 pt-2 border-t border-outline-variant/25">
                    <button data-action="open-canvas" data-id="${activePlan.outfit.outfit_id}" class="flex-1 h-10 rounded-xl bg-on-surface hover:bg-primary text-surface text-[12px] font-semibold flex items-center justify-center gap-1.5 transition-colors">
                      <span class="material-symbols-outlined text-[16px]">layers</span>
                      <span>Inspect in Canvas</span>
                    </button>
                    <button data-action="open-edit-plan" data-plan-id="${activePlan.plan_id}" class="h-10 px-4 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface text-[12px] font-semibold transition-colors">
                      Change Day Outfit
                    </button>
                  </div>
                </div>
              </div>
            `
                : ''
            }
          </section>

          <!-- Right: Saved Favourites Vault (5 cols) -->
          <aside class="lg:col-span-5 flex flex-col gap-3">
            <div class="rounded-2xl bg-surface-container-low p-5 shadow-atelier-sm atelier-border flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <div>
                  <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Saved Lookbook</span>
                  <h2 class="font-display-editorial text-[22px] font-semibold text-on-surface">Your Favourites</h2>
                </div>
                <span class="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">${favs.length}</span>
              </div>

              ${
                favs.length === 0
                  ? `<p class="text-[13px] text-on-surface-variant">Tap the heart icon on any recommendation to save favourites and assign them to any day of your week.</p>`
                  : `
                <div class="flex flex-col gap-2.5">
                  ${favs
                    .map(
                      (fav) => `
                    <div class="p-3 rounded-xl bg-surface flex items-center justify-between gap-3 atelier-border">
                      <div class="min-w-0">
                        <span class="text-[10px] font-bold uppercase text-primary">${Math.round(fav.outfit.compatibility_score)}% Match • ${escapeHtml(fav.outfit.occasion)}</span>
                        <h4 class="font-display-editorial text-[16px] font-semibold text-on-surface truncate">${escapeHtml(fav.outfit.title)}</h4>
                      </div>
                      <div class="flex items-center gap-1.5 flex-shrink-0">
                        ${
                          activePlan
                            ? `<button data-action="assign-plan-outfit" data-plan-id="${activePlan.plan_id}" data-outfit-id="${fav.outfit_id}" class="px-3 py-1.5 rounded-full bg-on-surface text-surface text-[11px] font-semibold hover:bg-primary transition-colors">Assign ${escapeHtml(activePlan.day_name.slice(0, 3))}</button>`
                            : ''
                        }
                        <button data-action="toggle-favourite" data-id="${fav.outfit_id}" class="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-error" title="Remove favourite">
                          <span class="material-symbols-outlined text-[16px] filled">favorite</span>
                        </button>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>
              `
              }
            </div>
          </aside>
        </div>
      `
      }
    </div>
  `;
}
