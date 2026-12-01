import { escapeHtml, safeImg } from '../ui.js';

const MOODS = ['minimalist', 'old money', 'smart casual', 'formal', 'casual'];

export function renderHomeView(state) {
  const firstName = (state.user?.name || 'Elena').split(' ')[0];
  const weather = state.weather || {
    location: state.profile?.default_location || 'Paris',
    temperature_c: 19,
    condition: 'Mild & Breezy',
    humidity: 48,
    clothing_advice: 'Ideal for breathable shirts paired with optional light layers.'
  };

  const heroOutfit =
    state.recommendations.length > 0
      ? state.recommendations[state.heroIndex % state.recommendations.length]
      : null;

  const isFav = heroOutfit
    ? state.favourites.some((f) => f.outfit_id === heroOutfit.outfit_id)
    : false;
  const isWorn = heroOutfit && state.wornTodayOutfitId === heroOutfit.outfit_id;

  const totalItems = state.wardrobeAudit?.total_items ?? state.wardrobe.length;
  const availableItems =
    state.wardrobeAudit?.available_items ?? state.wardrobe.filter((w) => w.is_available).length;
  const underusedCount = state.wardrobeAudit?.underused_items?.length ?? 0;
  const recentItems = state.wardrobe.slice(0, 4);
  const activePct = totalItems > 0 ? Math.round(((totalItems - underusedCount) / totalItems) * 100) : 100;
  const todayStr = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric'
  });

  return `
    <div class="max-w-[1440px] mx-auto w-full px-5 md:px-8 pt-4 pb-10 flex flex-col gap-6 md:gap-8 animate-atelier-in">
      <!-- Editorial Salutation & Context Bar -->
      <section class="flex flex-col gap-1.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[12px] font-semibold uppercase tracking-[0.06em] text-primary">Atelier Daily Edit</span>
          <span class="inline-flex items-center gap-1.5 text-on-surface-variant text-[10px] font-bold tracking-[0.06em] bg-surface-container px-2.5 py-1 rounded-full">
            <span class="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
            Live API Connected
          </span>
        </div>
        <div class="flex flex-col md:flex-row md:items-end md:justify-between gap-2">
          <h1 class="font-display-editorial text-[28px] md:text-[38px] leading-[1.2] font-medium text-on-surface">
            Good day, <span class="italic font-normal">${escapeHtml(firstName)}</span>
          </h1>
          <p class="text-[13px] text-on-surface-variant flex items-center gap-1.5">
            <span class="material-symbols-outlined text-[15px] text-tertiary">calendar_today</span>
            <span>${escapeHtml(todayStr)} • ${escapeHtml(weather.location)}, ${Math.round(weather.temperature_c)}°C ${escapeHtml(weather.condition)}</span>
          </p>
        </div>
      </section>

      <!-- Responsive 12-Col Editorial Grid -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
        <!-- Left Column: Hero Outfit from Backend Recommendation Engine (7 cols) -->
        <section class="lg:col-span-7 flex flex-col gap-2.5">
          <div class="flex items-center justify-between px-0.5">
            <div class="flex items-center gap-2">
              <h2 class="font-display-editorial text-[20px] md:text-[24px] font-semibold text-on-surface">Today's Curated Look</h2>
              <span class="material-symbols-outlined text-primary text-[18px]">verified</span>
            </div>
            <span class="font-display-editorial text-[16px] text-primary italic">
              ${heroOutfit ? `Look #${heroOutfit.outfit_id}` : 'Ready to Curate'}
            </span>
          </div>

          ${
            heroOutfit
              ? `
            <div class="relative rounded-2xl bg-surface-container overflow-hidden shadow-atelier-sm atelier-border flex flex-col">
              <!-- Outfit Mosaic Showcase -->
              <div class="relative w-full h-72 md:h-96 bg-surface-container-high overflow-hidden p-3 grid ${
                heroOutfit.items.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'
              } gap-2">
                ${heroOutfit.items
                  .slice(0, 3)
                  .map(
                    (piece) => `
                  <div class="relative rounded-xl overflow-hidden bg-surface-container-low h-full">
                    ${safeImg(piece.image_path, piece.name, 'w-full h-full object-cover', piece.name)}
                    <div class="absolute inset-0 bg-gradient-to-t from-inverse-surface/75 via-transparent to-transparent"></div>
                    <span class="absolute bottom-2 left-2 right-2 text-[10px] font-bold text-surface truncate">${escapeHtml(piece.category)}</span>
                  </div>
                `
                  )
                  .join('')}

                <div class="absolute top-3.5 inset-x-3.5 flex items-center justify-between z-10">
                  <div class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface/92 backdrop-blur-md shadow-sm">
                    <span class="material-symbols-outlined text-[16px] text-primary filled">auto_awesome</span>
                    <span class="text-[10px] font-bold tracking-wider uppercase text-on-surface">${Math.round(heroOutfit.compatibility_score)}% Match</span>
                  </div>
                  <div class="flex items-center gap-1.5">
                    <button data-action="toggle-favourite" data-id="${heroOutfit.outfit_id}" aria-label="Save to Favourites" class="w-9 h-9 rounded-full bg-surface/92 backdrop-blur-md text-on-surface flex items-center justify-center transition-transform active:scale-90 shadow-sm hover:bg-surface">
                      <span class="material-symbols-outlined text-[18px] ${isFav ? 'text-error filled' : ''}">${isFav ? 'favorite' : 'favorite_border'}</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Headline + Garment Architecture -->
              <div class="p-4 md:p-5 flex flex-col gap-3 bg-surface-container">
                <div class="flex items-baseline justify-between gap-2">
                  <div>
                    <span class="text-[10px] font-bold uppercase tracking-[0.1em] text-primary">${escapeHtml(heroOutfit.occasion)} • ${escapeHtml(heroOutfit.weather_condition)}</span>
                    <h3 class="font-display-editorial text-[22px] md:text-[26px] text-on-surface italic">${escapeHtml(heroOutfit.title)}</h3>
                  </div>
                  <span class="text-[12px] font-bold text-tertiary">$${Math.round(heroOutfit.estimated_total_price)}</span>
                </div>

                <p class="text-[13px] text-on-surface-variant leading-relaxed">${escapeHtml(heroOutfit.reason)}</p>

                <div class="grid grid-cols-2 gap-2">
                  ${heroOutfit.items
                    .map(
                      (piece) => `
                    <div class="flex items-center gap-2.5 p-2.5 rounded-xl bg-surface-container-low shadow-sm atelier-border">
                      <span class="w-2.5 h-2.5 rounded-full flex-shrink-0 bg-primary"></span>
                      <div class="flex flex-col min-w-0">
                        <span class="text-[11px] font-bold text-on-surface truncate">${escapeHtml(piece.name)}</span>
                        <span class="text-[10px] font-medium text-on-surface-variant truncate">${escapeHtml(piece.colour)} • ${escapeHtml(piece.category)}</span>
                      </div>
                    </div>
                  `
                    )
                    .join('')}
                </div>

                <div class="flex items-center gap-2 pt-1">
                  <button data-action="wear-hero-outfit" data-id="${heroOutfit.outfit_id}" class="flex-1 h-11 ${
                    isWorn ? 'bg-primary text-on-primary' : 'bg-on-surface text-surface hover:bg-primary'
                  } rounded-xl flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-sm">
                    <span class="material-symbols-outlined text-[18px]">${isWorn ? 'check_circle' : 'checkroom'}</span>
                    <span class="text-[12px] font-semibold tracking-wide">${isWorn ? 'Wear Logged ✨' : 'Wear Today'}</span>
                  </button>
                  <button data-action="cycle-hero-outfit" class="w-11 h-11 bg-surface-container-highest hover:bg-surface-dim text-on-surface rounded-xl flex items-center justify-center transition-all" title="Next recommended look">
                    <span class="material-symbols-outlined text-[20px] text-on-surface-variant">autorenew</span>
                  </button>
                  <button data-action="open-canvas" data-id="${heroOutfit.outfit_id}" class="w-11 h-11 bg-surface-container-highest hover:bg-surface-dim text-on-surface rounded-xl flex items-center justify-center transition-colors hover:text-primary" title="Inspect in Look Studio">
                    <span class="material-symbols-outlined text-[20px] text-on-surface-variant">north_east</span>
                  </button>
                </div>
              </div>
            </div>
          `
              : `
            <div class="rounded-2xl bg-surface-container-low p-8 text-center flex flex-col items-center gap-3 atelier-border">
              <span class="material-symbols-outlined text-[36px] text-primary">checkroom</span>
              <h3 class="font-display-editorial text-[22px] text-on-surface">Build Your Digital Wardrobe</h3>
              <p class="text-[13px] text-on-surface-variant max-w-md">Upload at least two garments (such as a Shirt and Trousers) so AI StyleMate can assemble scored outfit combinations.</p>
              <button data-action="open-add-garment" class="px-5 py-2.5 rounded-full bg-on-surface text-surface text-[12px] font-semibold">Upload First Garment</button>
            </div>
          `
          }
        </section>

        <!-- Right Column: Climate Insight, Equilibrium, Mood (5 cols) -->
        <div class="lg:col-span-5 flex flex-col gap-6">
          <section class="relative overflow-hidden rounded-2xl bg-surface-container-low p-4 shadow-atelier-sm atelier-border">
            <div class="relative z-10 flex items-start gap-3">
              <div class="w-9 h-9 rounded-full bg-surface-container-highest flex items-center justify-center flex-shrink-0 text-primary shadow-sm">
                <span class="material-symbols-outlined text-[20px]">air</span>
              </div>
              <div class="flex flex-col min-w-0 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <span class="text-[12px] font-semibold text-on-surface">Climate Insight (${escapeHtml(weather.location)})</span>
                  <span class="text-[10px] font-bold tracking-wider text-tertiary uppercase">Humidity ${weather.humidity}%</span>
                </div>
                <p class="text-[13px] text-on-surface-variant mt-0.5 leading-snug">${escapeHtml(weather.clothing_advice)}</p>
              </div>
            </div>
          </section>

          <!-- Wardrobe Snapshot -->
          <section class="flex flex-col gap-2.5">
            <div class="flex items-center justify-between px-0.5">
              <h2 class="font-display-editorial text-[20px] font-semibold text-on-surface">Wardrobe Equilibrium</h2>
              <button data-action="open-audit" class="text-[10px] text-primary uppercase tracking-[0.08em] font-bold hover:underline">Live Audit</button>
            </div>
            <div class="grid grid-cols-2 gap-2.5">
              <button data-nav="wardrobe" class="text-left p-3.5 rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between shadow-atelier-sm atelier-border">
                <div class="flex items-center justify-between w-full">
                  <span class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Catalog</span>
                  <span class="material-symbols-outlined text-primary text-[18px]">inventory_2</span>
                </div>
                <div class="mt-3 flex items-baseline gap-1.5">
                  <span class="font-display-editorial text-[28px] font-bold text-on-surface leading-none">${totalItems}</span>
                  <span class="text-[10px] font-bold text-tertiary">garments</span>
                </div>
                <span class="text-[11px] text-tertiary mt-1">${availableItems} available now</span>
              </button>

              <button data-nav="recommend" class="text-left p-3.5 rounded-2xl bg-surface-container-low hover:bg-surface-container transition-colors flex flex-col justify-between shadow-atelier-sm atelier-border">
                <div class="flex items-center justify-between w-full">
                  <span class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Favourites</span>
                  <span class="material-symbols-outlined text-secondary text-[18px]">favorite</span>
                </div>
                <div class="mt-3 flex items-baseline gap-1.5">
                  <span class="font-display-editorial text-[28px] font-bold text-on-surface leading-none">${state.favourites.length}</span>
                  <span class="text-[10px] font-bold text-tertiary">saved looks</span>
                </div>
                <span class="text-[11px] text-tertiary mt-1">${state.recommendationHistory.length} history logs</span>
              </button>

              <div class="p-3.5 rounded-2xl bg-surface-container-low flex items-center justify-between shadow-atelier-sm atelier-border">
                <div class="flex flex-col">
                  <span class="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">Rotation</span>
                  <span class="font-display-editorial text-[24px] font-bold text-on-surface mt-1 leading-tight">${activePct}%</span>
                  <span class="text-[11px] text-primary font-medium">${underusedCount} underused</span>
                </div>
                <div class="relative w-12 h-12 flex items-center justify-center flex-shrink-0">
                  <svg class="w-12 h-12 -rotate-90" viewBox="0 0 36 36">
                    <path class="text-surface-container-highest" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" stroke-width="3"></path>
                    <path class="text-primary" d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="currentColor" stroke-dasharray="${activePct}, 100" stroke-linecap="round" stroke-width="3"></path>
                  </svg>
                  <span class="material-symbols-outlined text-[16px] text-primary absolute">eco</span>
                </div>
              </div>

              <button data-nav="planner" class="text-left p-3.5 rounded-2xl bg-secondary-container/45 hover:bg-secondary-container/65 transition-colors flex flex-col justify-between shadow-atelier-sm">
                <div class="flex items-center justify-between w-full">
                  <span class="text-[10px] font-bold text-on-secondary-container uppercase tracking-wider">Weekly Plan</span>
                  <span class="material-symbols-outlined text-secondary text-[18px]">calendar_today</span>
                </div>
                <div class="mt-3 flex items-baseline gap-1.5">
                  <span class="font-display-editorial text-[28px] font-bold text-on-secondary-container leading-none">${state.weeklyPlans.length}</span>
                  <span class="text-[10px] font-bold text-on-secondary-container/80">days planned</span>
                </div>
                <span class="text-[11px] text-on-secondary-container/80 mt-1">Zero repeat sets</span>
              </button>
            </div>
          </section>

          <!-- Style Selector -->
          <section class="flex flex-col gap-2">
            <div class="flex items-center justify-between px-0.5">
              <h2 class="font-display-editorial text-[20px] font-semibold text-on-surface">Curator's Style</h2>
              <span class="text-[13px] text-tertiary">Generate for style</span>
            </div>
            <div class="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
              ${MOODS.map((m) => {
                const active = state.selectedStyle === m;
                return `
                  <button data-action="home-select-style" data-style="${m}" class="px-4 py-2 rounded-full text-[12px] font-semibold capitalize transition-all flex items-center gap-1.5 flex-shrink-0 ${
                    active
                      ? 'bg-on-surface text-surface shadow-sm'
                      : 'bg-surface-container text-on-surface hover:bg-surface-container-high'
                  }">
                    ${active ? '<span class="w-1.5 h-1.5 rounded-full bg-secondary-container"></span>' : ''}
                    ${escapeHtml(m)}
                  </button>
                `;
              }).join('')}
            </div>
          </section>
        </div>
      </div>

      <!-- Recently Cataloged & Stylist Suite -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        <section class="lg:col-span-6 flex flex-col gap-2.5">
          <div class="flex items-center justify-between px-0.5">
            <div class="flex items-center gap-2">
              <h2 class="font-display-editorial text-[20px] font-semibold text-on-surface">Recently Cataloged</h2>
              <span class="px-2 py-0.5 rounded-full bg-surface-container-high text-[10px] font-bold text-on-surface-variant">${recentItems.length}</span>
            </div>
            <button data-nav="wardrobe" class="text-[12px] font-semibold text-primary flex items-center gap-0.5 hover:underline">
              All Items
              <span class="material-symbols-outlined text-[16px]">chevron_right</span>
            </button>
          </div>
          <div class="flex md:grid md:grid-cols-4 gap-3 overflow-x-auto md:overflow-visible no-scrollbar pt-1 pb-2">
            ${recentItems
              .map(
                (item) => `
              <button data-action="open-garment" data-id="${item.id}" class="text-left flex flex-col min-w-[130px] md:min-w-0 rounded-2xl bg-surface-container hover:bg-surface-container-high transition-colors p-2 shadow-atelier-sm atelier-border flex-shrink-0 group">
                <div class="w-full h-28 md:h-32 rounded-xl bg-surface-container-highest overflow-hidden mb-2 relative">
                  ${safeImg(item.image_path, item.name, 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300', item.name)}
                  <span class="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-surface/85 backdrop-blur-sm text-[9px] text-on-surface font-bold uppercase tracking-wider">${escapeHtml(item.category)}</span>
                </div>
                <span class="text-[11px] font-bold text-on-surface truncate">${escapeHtml(item.name)}</span>
                <span class="text-[10px] text-tertiary truncate capitalize">${escapeHtml(item.colour)} • ${escapeHtml(item.pattern)}</span>
              </button>
            `
              )
              .join('')}
          </div>
        </section>

        <section class="lg:col-span-6 flex flex-col gap-2.5">
          <h2 class="font-display-editorial text-[20px] font-semibold text-on-surface px-0.5">Stylist Suite</h2>
          <div class="grid grid-cols-2 gap-3">
            <button data-nav="recommend" class="text-left p-4 rounded-2xl bg-surface-container flex flex-col justify-between shadow-atelier-sm atelier-border transition-transform active:scale-[0.98] hover:bg-surface-container-high group">
              <div class="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-primary shadow-sm mb-3 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <span class="material-symbols-outlined text-[20px]">magic_button</span>
              </div>
              <div>
                <h3 class="font-display-editorial text-[16px] font-semibold text-on-surface leading-tight">Instant Curate</h3>
                <p class="text-[12px] text-on-surface-variant mt-0.5">6-factor AI outfit scoring</p>
              </div>
            </button>

            <button data-nav="stylist" class="text-left p-4 rounded-2xl bg-surface-container flex flex-col justify-between shadow-atelier-sm atelier-border transition-transform active:scale-[0.98] hover:bg-surface-container-high group">
              <div class="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-primary shadow-sm mb-3 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <span class="material-symbols-outlined text-[20px]">forum</span>
              </div>
              <div>
                <h3 class="font-display-editorial text-[16px] font-semibold text-on-surface leading-tight">Concierge Chat</h3>
                <p class="text-[12px] text-on-surface-variant mt-0.5">Wardrobe-grounded AI stylist</p>
              </div>
            </button>

            <button data-nav="planner" class="text-left p-4 rounded-2xl bg-surface-container flex flex-col justify-between shadow-atelier-sm atelier-border transition-transform active:scale-[0.98] hover:bg-surface-container-high group">
              <div class="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-primary shadow-sm mb-3 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <span class="material-symbols-outlined text-[20px]">luggage</span>
              </div>
              <div>
                <h3 class="font-display-editorial text-[16px] font-semibold text-on-surface leading-tight">7-Day Planner</h3>
                <p class="text-[12px] text-on-surface-variant mt-0.5">Non-repeating weekly looks</p>
              </div>
            </button>

            <button data-action="open-audit" class="text-left p-4 rounded-2xl bg-surface-container flex flex-col justify-between shadow-atelier-sm atelier-border transition-transform active:scale-[0.98] hover:bg-surface-container-high group">
              <div class="w-9 h-9 rounded-full bg-surface flex items-center justify-center text-primary shadow-sm mb-3 group-hover:bg-primary group-hover:text-on-primary transition-colors">
                <span class="material-symbols-outlined text-[20px]">checklist</span>
              </div>
              <div>
                <h3 class="font-display-editorial text-[16px] font-semibold text-on-surface leading-tight">Closet Audit</h3>
                <p class="text-[12px] text-on-surface-variant mt-0.5">Spot underused garments</p>
              </div>
            </button>
          </div>
        </section>
      </div>
    </div>
  `;
}
