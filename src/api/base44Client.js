let token = localStorage.getItem('base44_token') || null;

const fetchApi = async (url, options = {}) => {
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  const response = await fetch(url, {
    ...options,
    headers,
  });
  
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    const error = new Error(errorData.message || 'Request failed');
    error.status = response.status;
    error.data = errorData;
    throw error;
  }
  
  return response.json();
};

export const base44 = {
  auth: {
    setToken(newToken) {
      token = newToken;
      if (newToken) {
        localStorage.setItem('base44_token', newToken);
      } else {
        localStorage.removeItem('base44_token');
      }
    },
    async me() {
      if (!token) throw { status: 401, message: "No token" };
      return fetchApi('/api/auth/me');
    },
    async loginViaEmailPassword(email, password) {
      const result = await fetchApi('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (result.access_token) {
        this.setToken(result.access_token);
      }
      return result.user;
    },
    async register({ email, password }) {
      return fetchApi('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
    },
    async verifyOtp({ email, otpCode }) {
      const result = await fetchApi('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email, otpCode }),
      });
      if (result.access_token) {
        this.setToken(result.access_token);
      }
      return result;
    },
    async resendOtp(email) {
      return fetchApi('/api/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
    loginWithProvider(provider, redirectUrl) {
      window.location.href = redirectUrl || '/';
    },
    logout(redirectUrl) {
      this.setToken(null);
      if (redirectUrl) {
        window.location.href = redirectUrl;
      }
    },
    redirectToLogin(redirectUrl) {
      window.location.href = '/login';
    },
    async resetPasswordRequest(email) {
      return fetchApi('/api/auth/reset-password-request', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
    },
    async resetPassword({ email, otp, newPassword }) {
      return fetchApi('/api/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email, otp, newPassword }),
      });
    }
  },
  entities: new Proxy({}, {
    get(target, entityName) {
      return {
        async list(sort, limit, offset) {
          return fetchApi(`/api/entities/${entityName}/query`, {
            method: 'POST',
            body: JSON.stringify({ sort, limit, offset }),
          });
        },
        async filter(filterObj, sort, limit) {
          return fetchApi(`/api/entities/${entityName}/query`, {
            method: 'POST',
            body: JSON.stringify({ filter: filterObj, sort, limit }),
          });
        },
        async get(id) {
          return fetchApi(`/api/entities/${entityName}/${id}`);
        },
        async create(data) {
          return fetchApi(`/api/entities/${entityName}`, {
            method: 'POST',
            body: JSON.stringify(data),
          });
        },
        async update(id, data) {
          return fetchApi(`/api/entities/${entityName}/${id}`, {
            method: 'PUT',
            body: JSON.stringify(data),
          });
        },
        async delete(id) {
          return fetchApi(`/api/entities/${entityName}/${id}`, {
            method: 'DELETE',
          });
        },
        subscribe(callback) {
          const eventSource = new EventSource(`/api/entities/${entityName}/subscribe`);
          eventSource.onmessage = (event) => {
            try {
              const parsed = JSON.parse(event.data);
              callback(parsed);
            } catch (e) {
              console.error("Error parsing subscription event", e);
            }
          };
          return () => {
            eventSource.close();
          };
        }
      };
    }
  }),
  integrations: {
    Core: {
      async UploadFile({ file }) {
        const formData = new FormData();
        formData.append('file', file);
        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        if (!response.ok) {
          throw new Error('Upload failed');
        }
        return response.json();
      }
    }
  }
};
