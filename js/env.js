// Runtime environment configuration (mirrors frontend/.env VITE_API_BASE_URL)
const isSeparateDevFrontend = ['5173', '3000', '4173'].includes(window.location.port);
window.__ENV__ = {
  VITE_API_BASE_URL: isSeparateDevFrontend ? 'http://127.0.0.1:8000' : 'https://ai-stylemate.onrender.com',
  VITE_APP_NAME: 'AI StyleMate'
};
