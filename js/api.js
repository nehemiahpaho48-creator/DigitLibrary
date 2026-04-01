const API_BASE = 'api';

const api = {
    async request(endpoint, options = {}) {
        try {
            const url = `${API_BASE}/${endpoint}`;
            const response = await fetch(url, {
                ...options,
                headers: {
                    'Content-Type': 'application/json',
                    ...options.headers,
                }
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'API Request Failed');
            }
            return data;
        } catch (err) {
            console.error('API Error:', err);
            throw err;
        }
    },

    auth: {
        login: (username, password) => api.request('auth.php?action=login', {
            method: 'POST',
            body: JSON.stringify({ username, password })
        }),
        logout: () => api.request('auth.php?action=logout', { method: 'POST' }),
        getSession: () => api.request('auth.php?action=session')
    },

    books: {
        getAll: () => api.request('books.php'),
        getById: (id) => api.request(`books.php?id=${id}`)
    },

    borrow: {
        borrowBook: (bookId) => api.request('borrow.php?action=borrow', {
            method: 'POST',
            body: JSON.stringify({ book_id: bookId })
        }),
        returnBook: (bookId) => api.request('borrow.php?action=return', {
            method: 'POST',
            body: JSON.stringify({ book_id: bookId })
        }),
        getHistory: () => api.request('borrow.php?action=history')
    }
};
