import { escapeHtml } from '../ui.js';

export function renderAuthView(state) {
  const isRegister = state.authMode === 'register';

  return `
    <div class="min-h-screen bg-surface flex flex-col justify-center items-center px-5 py-10 animate-atelier-in">
      <div class="w-full max-w-4xl grid grid-cols-1 md:grid-cols-12 rounded-3xl overflow-hidden bg-surface-container-lowest shadow-atelier-lg atelier-border">
        <!-- Left Editorial Atelier Intro -->
        <div class="md:col-span-5 bg-on-surface text-surface p-7 md:p-9 flex flex-col justify-between gap-8 relative overflow-hidden">
          <div class="absolute -right-12 -bottom-12 w-48 h-48 rounded-full bg-primary/25 blur-2xl pointer-events-none"></div>
          <div class="relative z-10 flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3L14.6 8.8L20.5 9.6L16.1 13.7L17.2 19.6L12 16.7L6.8 19.6L7.9 13.7L3.5 9.6L9.4 8.8L12 3Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
                <circle cx="12" cy="12" r="2.2" fill="#ebbe9b"/>
              </svg>
            </div>
            <div>
              <span class="text-[10px] font-bold uppercase tracking-[0.14em] text-primary-fixed-dim block">Warm Atelier</span>
              <span class="font-display-editorial text-[22px] font-semibold">AI StyleMate</span>
            </div>
          </div>

          <div class="relative z-10 flex flex-col gap-3">
            <h1 class="font-display-editorial text-[32px] leading-[1.15] font-medium">
              Your personal wardrobe, <span class="italic text-primary-fixed-dim">intelligently curated.</span>
            </h1>
            <p class="text-[13px] text-surface/80 leading-relaxed">
              Upload garments for OpenCV &amp; Scikit-learn colour analysis, receive 6-factor outfit scores tailored to live weather, plan 7 non-repeating looks, and consult Mate AI.
            </p>
          </div>

          <div class="relative z-10 flex flex-col gap-2 text-[11px] text-surface/75">
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[16px] text-primary-fixed-dim">verified</span>
              <span>JWT Protected Personal Vault &amp; SQLite/PostgreSQL DB</span>
            </div>
            <div class="flex items-center gap-2">
              <span class="material-symbols-outlined text-[16px] text-primary-fixed-dim">auto_awesome</span>
              <span>Colour (30%) • Occasion (25%) • Weather (15%) Engine</span>
            </div>
          </div>
        </div>

        <!-- Right Auth Form -->
        <div class="md:col-span-7 p-7 md:p-10 flex flex-col justify-center gap-6">
          <div class="flex items-center justify-between gap-2">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-primary">Atelier Access</span>
              <h2 class="font-display-editorial text-[26px] font-semibold text-on-surface">
                ${isRegister ? 'Create Your Wardrobe' : 'Welcome Back'}
              </h2>
            </div>
            <div class="flex bg-surface-container p-1 rounded-full atelier-border">
              <button data-action="switch-auth-mode" data-mode="login" class="px-3.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                !isRegister ? 'bg-on-surface text-surface' : 'text-on-surface-variant'
              }">Sign In</button>
              <button data-action="switch-auth-mode" data-mode="register" class="px-3.5 py-1 rounded-full text-[11px] font-bold transition-all ${
                isRegister ? 'bg-on-surface text-surface' : 'text-on-surface-variant'
              }">Register</button>
            </div>
          </div>

          <form id="authForm" class="flex flex-col gap-3.5">
            ${
              isRegister
                ? `
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div class="sm:col-span-2 flex flex-col gap-1">
                  <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Full Name</label>
                  <input id="authName" required minlength="2" placeholder="Elena Vance" class="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none text-[14px]" />
                </div>
                <div class="flex flex-col gap-1">
                  <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Age (Optional)</label>
                  <input id="authAge" type="number" min="13" max="120" placeholder="24" class="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none text-[14px]" />
                </div>
              </div>
            `
                : ''
            }

            <div class="flex flex-col gap-1">
              <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Email Address</label>
              <input id="authEmail" type="email" required value="${!isRegister ? 'elena@stylemate.ai' : ''}" placeholder="you@example.com" class="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none text-[14px]" />
            </div>

            <div class="flex flex-col gap-1">
              <label class="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Password</label>
              <input id="authPassword" type="password" required minlength="8" value="${!isRegister ? 'StyleMate2026!' : ''}" placeholder="Minimum 8 characters" class="h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/60 focus:border-primary focus:outline-none text-[14px]" />
            </div>

            <button type="submit" id="authSubmitBtn" class="mt-1 h-11 rounded-xl bg-on-surface hover:bg-primary text-surface text-[13px] font-semibold transition-colors shadow-sm flex items-center justify-center gap-2">
              <span class="material-symbols-outlined text-[18px]">${isRegister ? 'person_add' : 'login'}</span>
              <span>${escapeHtml(isRegister ? 'Create Account & Enter Atelier' : 'Sign In to Atelier')}</span>
            </button>
          </form>

          <div class="relative flex items-center py-1">
            <div class="flex-grow border-t border-outline-variant/40"></div>
            <span class="flex-shrink mx-3 text-[10px] font-bold uppercase tracking-wider text-tertiary">Quick Demo</span>
            <div class="flex-grow border-t border-outline-variant/40"></div>
          </div>

          <button data-action="demo-login" type="button" class="h-11 rounded-xl bg-secondary-container/70 hover:bg-secondary-container text-on-secondary-container text-[13px] font-semibold transition-colors flex items-center justify-center gap-2">
            <span class="material-symbols-outlined text-[18px]">auto_awesome</span>
            <span>Continue as Elena Vance (Seeded Demo Account)</span>
          </button>
        </div>
      </div>
    </div>
  `;
}
