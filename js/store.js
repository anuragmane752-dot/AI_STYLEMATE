import { api, getStoredToken, setStoredToken, setUnauthorizedHandler } from './api.js';

const defaultState = {
  token: getStoredToken(),
  authMode: 'login', // 'login' | 'register'
  isBootstrapping: false,
  isBusy: false,
  user: null,
  profile: null,
  weather: null,
  wardrobe: [],
  wardrobeAudit: null,
  recommendations: [],
  recommendationHistory: [],
  favourites: [],
  weeklyPlans: [],
  feedbackByOutfitId: {},
  expandedOutfitIds: [],
  activeTab: 'dashboard',
  heroIndex: 0,
  wornTodayOutfitId: null,
  wardrobeSearch: '',
  wardrobeCategory: 'all',
  wardrobeColor: null,
  wardrobeSort: 'recents',
  selectedOccasion: 'Office',
  selectedStyle: 'smart casual',
  maxBudget: '',
  selectedPlannerDate: null,
  chatMessages: [
    {
      id: 'welcome-1',
      sender: 'stylist',
      text: 'Bonjour! I am Mate AI, connected directly to your SQLite digital wardrobe and live weather service. Ask me what to wear for an occasion, anchor an outfit around a specific garment, or filter within your budget.',
      time: 'Online'
    }
  ]
};

class Store {
  constructor() {
    this.state = { ...defaultState };
    this.listeners = new Set();

    setUnauthorizedHandler(() => {
      setStoredToken('');
      this.setState({
        ...defaultState,
        token: ''
      });
    });
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  setState(updater, { render = true } = {}) {
    if (typeof updater === 'function') {
      this.state = updater(this.state);
    } else {
      this.state = { ...this.state, ...updater };
    }
    if (render) {
      this.listeners.forEach((fn) => fn(this.state));
    }
  }

  async bootstrapSession() {
    const token = getStoredToken();
    if (!token) {
      this.setState({ token: '', user: null, isBootstrapping: false });
      return;
    }

    this.setState({ token, isBootstrapping: true });
    try {
      const [user, profile, wardrobe, audit, favourites, plans, history] = await Promise.all([
        api.me(),
        api.getProfile(),
        api.listWardrobe(),
        api.auditWardrobe(),
        api.listFavourites(),
        api.getWeeklyPlans(),
        api.getRecommendationHistory()
      ]);

      const weather = await api.getWeather(profile?.default_location || 'Paris').catch(() => null);

      let recommendations = [];
      if (history && history.length > 0) {
        const recentIds = [...new Set(history.slice(0, 5).map((h) => h.outfit_id))];
        recommendations = await Promise.all(
          recentIds.map((id) => api.getRecommendationDetail(id).catch(() => null))
        );
        recommendations = recommendations.filter(Boolean);
      } else if (wardrobe && wardrobe.length >= 2) {
        const generated = await api
          .generateRecommendations({
            occasion: profile?.preferred_occasions?.[0] || 'Office',
            location: profile?.default_location || 'Paris'
          })
          .catch(() => null);
        recommendations = generated?.recommendations || [];
      }

      this.setState({
        token,
        user,
        profile,
        weather,
        wardrobe: wardrobe || [],
        wardrobeAudit: audit,
        favourites: favourites || [],
        weeklyPlans: plans || [],
        recommendationHistory: history || [],
        recommendations,
        selectedOccasion: profile?.preferred_occasions?.[0] || 'Office',
        selectedStyle: profile?.preferred_styles?.[0] || 'smart casual',
        isBootstrapping: false
      });
    } catch {
      setStoredToken('');
      this.setState({
        ...defaultState,
        token: '',
        isBootstrapping: false
      });
    }
  }

  async refreshWardrobeAndAudit() {
    const [wardrobe, wardrobeAudit] = await Promise.all([
      api.listWardrobe(),
      api.auditWardrobe()
    ]);
    this.setState({ wardrobe, wardrobeAudit });
  }

  async refreshFavourites() {
    const favourites = await api.listFavourites();
    this.setState({ favourites });
  }

  async refreshPlanner() {
    const weeklyPlans = await api.getWeeklyPlans();
    this.setState({ weeklyPlans });
  }

  getOutfitById(outfitId) {
    const idNum = Number(outfitId);
    const fromRecs = this.state.recommendations.find((o) => o.outfit_id === idNum);
    if (fromRecs) return fromRecs;
    const fromFavs = this.state.favourites.find((f) => f.outfit_id === idNum)?.outfit;
    if (fromFavs) return fromFavs;
    const fromPlans = this.state.weeklyPlans.find((p) => p.outfit?.outfit_id === idNum)?.outfit;
    return fromPlans || null;
  }
}

export const store = new Store();
