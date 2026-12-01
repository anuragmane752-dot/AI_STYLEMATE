import { resolveMediaUrl } from './api.js';

let toastTimer = null;

export function showToast(message, iconName = 'check_circle') {
  const toast = document.getElementById('toastNotification');
  const msg = document.getElementById('toastMessage');
  const icon = document.getElementById('toastIcon');
  if (!toast || !msg || !icon) return;

  msg.textContent = message;
  icon.textContent = iconName;

  toast.classList.remove('opacity-0', 'pointer-events-none', 'translate-y-3');
  toast.classList.add('opacity-100', 'translate-y-0');

  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('opacity-0', 'pointer-events-none', 'translate-y-3');
    toast.classList.remove('opacity-100', 'translate-y-0');
  }, 2800);
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function safeImg(src, alt, classes = '', fallbackLabel = 'Atelier Piece') {
  const resolved = resolveMediaUrl(src);
  const escapedAlt = escapeHtml(alt || fallbackLabel);
  const escapedLabel = escapeHtml(fallbackLabel);
  return `<img src="${escapeHtml(resolved)}" alt="${escapedAlt}" loading="lazy" class="${classes}" onerror="this.onerror=null;this.style.display='none';if(!this.nextElementSibling||!this.nextElementSibling.classList.contains('img-fallback')){const d=document.createElement('div');d.className='img-fallback w-full h-full flex flex-col items-center justify-center bg-surface-container-high text-tertiary p-3 text-center';d.innerHTML='<span class=\\'material-symbols-outlined text-[24px] text-primary mb-1\\'>checkroom</span><span class=\\'text-[11px] font-semibold tracking-wide\\'>${escapedLabel}</span>';this.insertAdjacentElement('afterend',d);}" />`;
}

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Home', title: 'Dashboard', icon: 'auto_awesome' },
  { id: 'wardrobe', label: 'Wardrobe', title: 'Wardrobe', icon: 'checkroom' },
  { id: 'recommend', label: 'Recommend', title: 'Recommend', icon: 'style' },
  { id: 'stylist', label: 'Stylist', title: 'Stylist', icon: 'forum' },
  { id: 'planner', label: 'Planner', title: 'Planner', icon: 'calendar_today' }
];

export function renderHeader(state) {
  const activeMeta = NAV_ITEMS.find((n) => n.id === state.activeTab) || NAV_ITEMS[0];
  const userName = state.user?.name || 'Guest';
  const firstName = userName.split(' ')[0];
  const initials = userName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  const tempText = state.weather
    ? `${Math.round(state.weather.temperature_c)}°C ${state.weather.location}`
    : state.profile?.default_location || 'Paris';

  return `
    <header class="fixed top-0 w-full z-50 bg-surface/92 backdrop-blur-xl shadow-[0_1px_8px_rgba(28,25,23,0.04)] pt-safe border-b border-outline-variant/20">
      <div class="max-w-[1440px] mx-auto h-16 px-5 md:px-8 flex items-center justify-between gap-3">
        <button data-nav="dashboard" class="flex items-center gap-2.5 min-w-0 text-left group">
          <div class="w-9 h-9 rounded-xl bg-on-surface text-surface flex items-center justify-center flex-shrink-0 shadow-sm group-hover:bg-primary transition-colors">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 3L14.6 8.8L20.5 9.6L16.1 13.7L17.2 19.6L12 16.7L6.8 19.6L7.9 13.7L3.5 9.6L9.4 8.8L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
              <circle cx="12" cy="12" r="2.2" fill="#ebbe9b"/>
            </svg>
          </div>
          <div class="flex flex-col min-w-0">
            <span class="text-[10px] font-bold uppercase tracking-[0.1em] text-on-surface-variant leading-tight">StyleMate</span>
            <span class="font-display-editorial text-[20px] font-semibold text-on-surface leading-tight truncate">${activeMeta.title}</span>
          </div>
        </button>

        <nav class="hidden md:flex items-center gap-1 bg-surface-container-low p-1 rounded-full atelier-border" aria-label="Primary Navigation">
          ${NAV_ITEMS.map((item) => {
            const isActive = item.id === state.activeTab;
            return `
              <button data-nav="${item.id}" class="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-[13px] font-semibold transition-all ${
                isActive
                  ? 'bg-on-surface text-surface shadow-sm'
                  : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
              }">
                <span class="material-symbols-outlined text-[17px] ${isActive ? 'filled' : ''}">${item.icon}</span>
                <span>${item.label}</span>
              </button>
            `;
          }).join('')}
        </nav>

        <div class="flex items-center gap-2.5 flex-shrink-0">
          <button data-action="open-context" class="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-surface-container-low hover:bg-surface-container transition-colors shadow-[0_1px_4px_rgba(28,25,23,0.04)] atelier-border">
            <span class="material-symbols-outlined text-primary text-[16px]">${state.weather?.is_rain ? 'rainy' : 'wb_sunny'}</span>
            <span class="text-[11px] font-bold tracking-wide text-on-surface">${escapeHtml(tempText)}</span>
          </button>
          <button data-action="open-profile" aria-label="User Profile" class="flex items-center gap-2 p-0.5 pr-1 md:pr-2.5 rounded-full hover:bg-surface-container-low transition-colors">
            <div class="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center text-[11px] font-bold ring-1 ring-outline-variant/40">
              ${escapeHtml(initials)}
            </div>
            <span class="hidden lg:inline text-[12px] font-semibold text-on-surface">${escapeHtml(firstName)}</span>
          </button>
        </div>
      </div>
    </header>
  `;
}

export function renderBottomNav(activeTab) {
  return `
    <nav class="md:hidden fixed bottom-0 w-full z-50 pb-safe bg-surface/92 backdrop-blur-xl shadow-[0_-4px_20px_-2px_rgba(28,25,23,0.06)] border-t border-outline-variant/20" aria-label="Mobile Navigation">
      <div class="flex items-center justify-around h-16 px-1">
        ${NAV_ITEMS.map((item) => {
          const isActive = item.id === activeTab;
          return `
            <button data-nav="${item.id}" aria-current="${isActive ? 'page' : 'false'}" class="flex flex-col items-center justify-center min-w-[58px] min-h-[44px] gap-0.5 transition-colors ${
              isActive ? 'text-primary font-bold' : 'text-on-surface-variant hover:text-on-surface'
            }">
              <span class="material-symbols-outlined text-[22px] ${isActive ? 'filled' : ''}">${item.icon}</span>
              <span class="text-[10px] font-bold tracking-[0.06em]">${item.label}</span>
            </button>
          `;
        }).join('')}
      </div>
    </nav>
  `;
}
