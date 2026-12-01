import { api, setStoredToken } from './api.js';
import {
  openAddGarmentModal,
  openAuditModal,
  openCameraTryOnModal,
  openContextModal,
  openEditGarmentModal,
  openEditPlanModal,
  openGarmentModal,
  openLookCanvasModal,
  openProfileModal
} from './modals.js';
import { store } from './store.js';
import { renderBottomNav, renderHeader, showToast } from './ui.js';
import { renderAuthView } from './views/auth.js';
import { renderHomeView } from './views/home.js';
import { renderPlannerView } from './views/planner.js';
import { renderRecommendView } from './views/recommend.js';
import { renderStylistView } from './views/stylist.js';
import { renderWardrobeView } from './views/wardrobe.js';

const appEl = document.getElementById('app');

async function performLogin(email, password) {
  const tokenRes = await api.login({ email, password });
  setStoredToken(tokenRes.access_token);
  await store.bootstrapSession();
  showToast('Welcome to AI StyleMate Atelier', 'auto_awesome');
}

function render() {
  const state = store.state;

  if (!state.token || (!state.user && !state.isBootstrapping)) {
    appEl.innerHTML = renderAuthView(state);
    bindAuthHandlers();
    return;
  }

  if (state.isBootstrapping && !state.user) {
    appEl.innerHTML = `
      <div class="min-h-screen bg-surface flex flex-col items-center justify-center gap-3">
        <span class="material-symbols-outlined text-[36px] text-primary animate-spin">sync</span>
        <p class="font-display-editorial text-[20px] text-on-surface">Opening Your Atelier...</p>
      </div>
    `;
    return;
  }

  let mainContent = '';
  switch (state.activeTab) {
    case 'wardrobe':
      mainContent = renderWardrobeView(state);
      break;
    case 'recommend':
      mainContent = renderRecommendView(state);
      break;
    case 'stylist':
      mainContent = renderStylistView(state);
      break;
    case 'planner':
      mainContent = renderPlannerView(state);
      break;
    case 'dashboard':
    default:
      mainContent = renderHomeView(state);
      break;
  }

  appEl.innerHTML = `
    ${renderHeader(state)}
    <main class="flex-1 flex flex-col w-full pt-16 pb-20 md:pb-8 bg-surface">
      ${mainContent}
    </main>
    ${renderBottomNav(state.activeTab)}
  `;

  bindViewSpecificHandlers();
}

function bindAuthHandlers() {
  const form = document.getElementById('authForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const btn = document.getElementById('authSubmitBtn');
    btn.disabled = true;

    try {
      if (store.state.authMode === 'register') {
        const name = document.getElementById('authName').value.trim();
        const ageRaw = document.getElementById('authAge').value.trim();
        await api.register({
          name,
          email,
          password,
          age: ageRaw ? Number(ageRaw) : null
        });
      }
      await performLogin(email, password);
    } catch (err) {
      btn.disabled = false;
      showToast(err.message, 'error');
    }
  });
}

function bindViewSpecificHandlers() {
  const searchInput = document.getElementById('wardrobeSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      store.setState((s) => ({ ...s, wardrobeSearch: e.target.value }));
      const next = document.getElementById('wardrobeSearchInput');
      if (next) {
        next.focus();
        next.setSelectionRange(pos, pos);
      }
    });
  }

  const budgetInput = document.getElementById('recBudgetInput');
  if (budgetInput) {
    budgetInput.addEventListener('input', (e) => {
      store.setState((s) => ({ ...s, maxBudget: e.target.value }), { render: false });
    });
  }

  const chatForm = document.getElementById('stylistChatForm');
  if (chatForm) {
    chatForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('stylistChatInput');
      const sendBtn = document.getElementById('stylistSendBtn');
      const text = input?.value.trim();
      if (!text) return;

      store.setState((s) => ({
        ...s,
        chatMessages: [
          ...s.chatMessages,
          { id: `u-${Date.now()}`, sender: 'user', text, time: 'Just now' }
        ]
      }));
      if (sendBtn) sendBtn.disabled = true;

      try {
        const res = await api.sendChat({
          message: text,
          location: store.state.weather?.location || store.state.profile?.default_location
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
        window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
      } catch (err) {
        showToast(err.message, 'error');
      } finally {
        if (sendBtn) sendBtn.disabled = false;
      }
    });
  }
}

document.addEventListener('click', async (e) => {
  if (!e.target.closest('.garment-dropdown') && !e.target.closest('[data-action="toggle-garment-menu"]')) {
    document.querySelectorAll('.garment-dropdown').forEach((m) => {
      m.classList.add('hidden');
      m.classList.remove('flex');
    });
  }

  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    const targetTab = navBtn.getAttribute('data-nav');
    if (targetTab && targetTab !== store.state.activeTab) {
      store.setState((s) => ({ ...s, activeTab: targetTab }));
      window.scrollTo(0, 0);
    }
    return;
  }

  const actionBtn = e.target.closest('[data-action]');
  if (!actionBtn) return;

  const action = actionBtn.getAttribute('data-action');
  const id = actionBtn.getAttribute('data-id');

  try {
    switch (action) {
      case 'switch-auth-mode': {
        store.setState({ authMode: actionBtn.getAttribute('data-mode') || 'login' });
        break;
      }

      case 'demo-login': {
        actionBtn.disabled = true;
        await performLogin('elena@stylemate.ai', 'StyleMate2026!');
        break;
      }

      case 'cycle-hero-outfit': {
        store.setState((s) => ({ ...s, heroIndex: s.heroIndex + 1 }));
        break;
      }

      case 'wear-hero-outfit': {
        const outfit = store.getOutfitById(id);
        if (!outfit) break;
        await Promise.all(
          outfit.items.map((it) => api.updateWardrobeItem(it.id, { increment_usage: true }))
        );
        await store.refreshWardrobeAndAudit();
        store.setState({ wornTodayOutfitId: Number(id) });
        showToast('Logged wear count for all items in outfit', 'checkroom');
        break;
      }

      case 'home-select-style': {
        const style = actionBtn.getAttribute('data-style');
        store.setState({ selectedStyle: style });
        const res = await api.generateRecommendations({
          occasion: store.state.selectedOccasion,
          location: store.state.weather?.location,
          style_override: style
        });
        store.setState({ recommendations: res.recommendations, heroIndex: 0 });
        showToast(`Curated ${style} combinations`, 'auto_awesome');
        break;
      }

      case 'toggle-favourite': {
        const oid = Number(id);
        const isFav = store.state.favourites.some((f) => f.outfit_id === oid);
        if (isFav) {
          await api.removeFavourite(oid);
          showToast('Removed from Favourites', 'favorite_border');
        } else {
          await api.addFavourite(oid);
          showToast('Saved to Favourites', 'favorite');
        }
        await store.refreshFavourites();
        break;
      }

      case 'feedback-outfit': {
        const oid = Number(id);
        const liked = actionBtn.getAttribute('data-liked') === 'true';
        await api.submitFeedback({
          outfit_id: oid,
          liked,
          rating: liked ? 5 : 1
        });
        store.setState((s) => ({
          ...s,
          feedbackByOutfitId: { ...s.feedbackByOutfitId, [oid]: liked }
        }));
        showToast(liked ? 'Liked — future rankings tuned' : 'Disliked — future rankings tuned', liked ? 'thumb_up' : 'thumb_down');
        break;
      }

      case 'open-canvas':
        openLookCanvasModal(id);
        break;

      case 'open-camera-tryon':
        openCameraTryOnModal({
          garmentId: actionBtn.getAttribute('data-garment-id') || id || null,
          outfitId: actionBtn.getAttribute('data-outfit-id') || null
        });
        break;

      case 'open-garment':
        openGarmentModal(id);
        break;

      case 'open-add-garment':
        openAddGarmentModal();
        break;

      case 'open-edit-garment':
        openEditGarmentModal(id);
        break;

      case 'toggle-garment-menu': {
        e.stopPropagation();
        const target = document.getElementById(`garment-menu-${id}`);
        document.querySelectorAll('.garment-dropdown').forEach((m) => {
          if (m !== target) {
            m.classList.add('hidden');
            m.classList.remove('flex');
          }
        });
        if (target) {
          target.classList.toggle('hidden');
          target.classList.toggle('flex');
        }
        break;
      }

      case 'log-garment-wear': {
        await api.updateWardrobeItem(Number(id), { increment_usage: true });
        await store.refreshWardrobeAndAudit();
        showToast('Wear logged to usage tracker', 'check_circle');
        break;
      }

      case 'toggle-garment-avail': {
        const item = store.state.wardrobe.find((w) => w.id === Number(id));
        if (!item) break;
        await api.updateWardrobeItem(item.id, { is_available: !item.is_available });
        await store.refreshWardrobeAndAudit();
        showToast(item.is_available ? 'Marked unavailable' : 'Marked available', 'visibility');
        break;
      }

      case 'pair-garment': {
        const item = store.state.wardrobe.find((w) => w.id === Number(id));
        if (!item) break;
        const promptText = `Suggest an outfit with my ${item.colour} ${item.name}.`;
        store.setState((s) => ({
          ...s,
          activeTab: 'stylist',
          chatMessages: [
            ...s.chatMessages,
            { id: `u-${Date.now()}`, sender: 'user', text: promptText, time: 'Just now' }
          ]
        }));
        window.scrollTo(0, 0);
        const res = await api.sendChat({ message: promptText });
        store.setState((s) => ({
          ...s,
          chatMessages: [
            ...s.chatMessages,
            { id: `a-${Date.now()}`, sender: 'stylist', text: res.reply, outfit: res.suggested_outfit, time: 'Just now' }
          ]
        }));
        break;
      }

      case 'remove-garment': {
        await api.deleteWardrobeItem(Number(id));
        await store.refreshWardrobeAndAudit();
        showToast('Garment deleted from database', 'delete_outline');
        break;
      }

      case 'filter-category':
        store.setState({ wardrobeCategory: actionBtn.getAttribute('data-cat') });
        break;

      case 'filter-color': {
        const col = actionBtn.getAttribute('data-color');
        store.setState((s) => ({ ...s, wardrobeColor: s.wardrobeColor === col ? null : col }));
        break;
      }

      case 'reset-wardrobe-filters':
        store.setState({
          wardrobeCategory: 'all',
          wardrobeColor: null,
          wardrobeSearch: '',
          wardrobeSort: 'recents'
        });
        break;

      case 'clear-wardrobe-search':
        store.setState({ wardrobeSearch: '' });
        break;

      case 'cycle-wardrobe-sort': {
        const order = ['recents', 'most-worn', 'least-worn', 'confidence'];
        const next = order[(order.indexOf(store.state.wardrobeSort) + 1) % order.length];
        store.setState({ wardrobeSort: next });
        break;
      }

      case 'select-occasion':
        store.setState({ selectedOccasion: actionBtn.getAttribute('data-occasion') });
        break;

      case 'select-rec-style':
        store.setState({ selectedStyle: actionBtn.getAttribute('data-style') });
        break;

      case 'generate-outfits': {
        actionBtn.disabled = true;
        actionBtn.innerHTML = `
          <span class="material-symbols-outlined text-[20px] animate-spin text-primary-fixed-dim">sync</span>
          <span class="text-[14px] font-semibold tracking-wide">Scoring Combinations...</span>
        `;
        const budgetRaw = store.state.maxBudget?.trim();
        const res = await api.generateRecommendations({
          occasion: store.state.selectedOccasion,
          location: store.state.weather?.location || store.state.profile?.default_location,
          style_override: store.state.selectedStyle,
          max_budget: budgetRaw ? Number(budgetRaw) : null
        });
        const history = await api.getRecommendationHistory();
        store.setState({
          recommendations: res.recommendations,
          recommendationHistory: history,
          heroIndex: 0
        });
        showToast(`Generated top ${res.recommendations.length} AI outfits`, 'auto_awesome');
        break;
      }

      case 'toggle-accordion': {
        const oid = Number(id);
        store.setState((s) => {
          const cur = s.expandedOutfitIds || [];
          const exists = cur.includes(oid);
          return {
            ...s,
            expandedOutfitIds: exists ? cur.filter((x) => x !== oid) : [...cur, oid]
          };
        });
        break;
      }

      case 'use-prompt': {
        const input = document.getElementById('stylistChatInput');
        if (input) {
          input.value = actionBtn.getAttribute('data-prompt') || '';
          input.focus();
        }
        break;
      }

      case 'generate-weekly-plan': {
        actionBtn.disabled = true;
        const plans = await api.generateWeeklyPlan({
          location: store.state.weather?.location || store.state.profile?.default_location
        });
        store.setState({
          weeklyPlans: plans,
          selectedPlannerDate: plans[0]?.plan_date || null
        });
        showToast('Generated 7-day non-repeating plan', 'calendar_today');
        break;
      }

      case 'select-planner-date':
        store.setState({ selectedPlannerDate: actionBtn.getAttribute('data-date') });
        break;

      case 'open-edit-plan':
        openEditPlanModal(actionBtn.getAttribute('data-plan-id'));
        break;

      case 'assign-plan-outfit': {
        const planId = Number(actionBtn.getAttribute('data-plan-id'));
        const outfitId = Number(actionBtn.getAttribute('data-outfit-id'));
        await api.updateWeeklyPlan(planId, { outfit_id: outfitId });
        await store.refreshPlanner();
        showToast('Assigned favourite to weekly plan', 'calendar_today');
        break;
      }

      case 'open-context':
        openContextModal();
        break;

      case 'open-audit':
        openAuditModal();
        break;

      case 'open-profile':
        openProfileModal();
        break;
    }
  } catch (err) {
    showToast(err.message || 'Action failed', 'error');
    if (actionBtn) actionBtn.disabled = false;
  }
});

store.subscribe(render);
render();
store.bootstrapSession();
