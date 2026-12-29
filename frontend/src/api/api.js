import axios from 'axios';

/* VITE_API_URL is empty, so API calls use same address where app is opened.
   Local dev: Vite proxy sends to backend.
   Docker / ngrok / production: nginx sends to backend.
   Do not change default to http://localhost:8080, it breaks ngrok for every visitor. */
   
const rawBase = import.meta.env.VITE_API_URL || '';
const baseURL = rawBase.replace(/\/+$/, '');

const api = axios.create({
    baseURL,
    withCredentials: true,
    headers: {
        'Content-Type': 'application/json'
    }
});

const authApi = axios.create({
    baseURL,
    withCredentials: true,
    headers: { 'Content-Type': 'application/json' },
});
let refreshInProgress;

// Before every API call, add JWT token if user is logged in
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = 'Bearer ' + token;
    }
    return config;
});

// If backend says 401, remove token and go to login page
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const request = error.config;
        const isAuthRequest = request?.url?.includes('/api/auth/');
        if (error.response?.status !== 401 || !request || request._retry || isAuthRequest) {
            return Promise.reject(error);
        }

        request._retry = true;
        try {
            if (!refreshInProgress) {
                refreshInProgress = authApi.post('/api/auth/refresh')
                    .finally(() => { refreshInProgress = null; });
            }
            const response = await refreshInProgress;
            const token = response.data.token;
            localStorage.setItem('token', token);
            request.headers = request.headers || {};
            request.headers.Authorization = `Bearer ${token}`;
            return api.request(request);
        } catch (refreshError) {
            localStorage.removeItem('token');
            if (window.location.pathname !== '/login' && window.location.pathname !== '/register') {
                window.location.href = '/login';
            }
            return Promise.reject(refreshError);
        }
    }
);

export default api;
export { baseURL as apiBaseURL };