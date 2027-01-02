import axios from 'axios';

const apiClient = axios.create({
  baseURL: 'http://localhost:4000'
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('sg_token');

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const requestUrl = error.config ? error.config.url : '';
    const isAuthRequest =
      requestUrl.includes('/api/auth/login') ||
      requestUrl.includes('/api/auth/register');

    if (error.response && error.response.status === 401 && !isAuthRequest) {
      localStorage.removeItem('sg_token');
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export { apiClient };
