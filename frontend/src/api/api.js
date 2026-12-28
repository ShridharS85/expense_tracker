import axios from 'axios';

/* VITE_API_URL is empty, so API calls use same address where app is opened.
   Local dev: Vite proxy sends to backend.
   Docker / ngrok / production: nginx sends to backend.
   Do not change default to http://localhost:8080, it breaks ngrok for every visitor. */
   
const rawBase = import.meta.env.VITE_API_URL || '';
const baseURL = rawBase.replace(/\/+$/, '');

const api = axios.create({
    baseURL,
    headers: {
        'Content-Type': 'application/json'
    }
});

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
    (error) => {
        if (error.response && error.response.status === 401) {
            localStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

export default api;
export { baseURL as apiBaseURL };