import axios from 'axios';

/* Trim any trailing slash from the configured base URL so '/api/...'
   paths never become '//api/...'. */
const rawBase = import.meta.env.VITE_API_URL || '';
const baseURL = rawBase.replace(/\/+$/, '');

const api = axios.create({
    baseURL,
    headers: {
        'Content-Type': 'application/json'
    }
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers = config.headers || {};
        config.headers.Authorization = 'Bearer ' + token;
    }
    return config;
});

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
