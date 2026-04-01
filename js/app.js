const app = {
    user: null,
    currentRoute: 'login',

    init() {
        this.cacheDOM();
        this.bindEvents();
        this.checkSession();
    },

    cacheDOM() {
        this.$app = document.getElementById('app');
        this.$navbar = document.getElementById('navbar');
        this.$logoutBtn = document.getElementById('logout-btn');
        this.$navLinks = document.querySelectorAll('nav a[data-route]');
        this.$notifications = document.getElementById('notifications');
        
        // Templates
        this.tplLogin = document.getElementById('tpl-login');
        this.tplCatalog = document.getElementById('tpl-catalog');
        this.tplBookCard = document.getElementById('tpl-book-card');
        this.tplBookDetails = document.getElementById('tpl-book-details');
        this.tplProfile = document.getElementById('tpl-profile');
        this.tplHistoryItem = document.getElementById('tpl-history-item');
    },

    bindEvents() {
        this.$logoutBtn.addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        this.$navLinks.forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const route = e.target.getAttribute('data-route');
                this.navigate(route);
            });
        });

        // Event delegation for dynamically loaded content
        this.$app.addEventListener('click', (e) => {
            if (e.target.matches('button[data-route]')) {
                const route = e.target.getAttribute('data-route');
                this.navigate(route);
            }
        });
    },

    async checkSession() {
        try {
            const res = await api.auth.getSession();
            this.user = res.user;
            this.navigate('catalog');
        } catch (err) {
            this.user = null;
            this.navigate('login');
        }
    },

    async logout() {
        try {
            await api.auth.logout();
            this.user = null;
            this.navigate('login');
            this.showNotification('Logged out successfully', 'success');
        } catch (err) {
            this.showNotification(err.message, 'error');
        }
    },

    navigate(route, params = {}) {
        this.currentRoute = route;
        this.updateNavUI();
        this.render();

        // Load specific route logic
        if (route === 'catalog') this.loadCatalog();
        if (route === 'details') this.loadBookDetails(params.id);
        if (route === 'profile') this.loadProfile();
    },

    updateNavUI() {
        if (!this.user || this.currentRoute === 'login') {
            this.$navbar.classList.add('hidden');
        } else {
            this.$navbar.classList.remove('hidden');
            this.$navLinks.forEach(link => {
                link.classList.toggle('active', link.getAttribute('data-route') === this.currentRoute);
            });
        }
    },

    render() {
        this.$app.innerHTML = '';
        let clone;
        switch (this.currentRoute) {
            case 'login':
                clone = this.tplLogin.content.cloneNode(true);
                this.$app.appendChild(clone);
                this.bindLoginForm();
                break;
            case 'catalog':
                clone = this.tplCatalog.content.cloneNode(true);
                this.$app.appendChild(clone);
                break;
            case 'details':
                clone = this.tplBookDetails.content.cloneNode(true);
                this.$app.appendChild(clone);
                break;
            case 'profile':
                clone = this.tplProfile.content.cloneNode(true);
                this.$app.appendChild(clone);
                break;
        }
    },

    bindLoginForm() {
        const form = document.getElementById('login-form');
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const username = form.username.value;
            const password = form.password.value;
            const btn = form.querySelector('button');
            btn.textContent = 'Signing in...';
            btn.disabled = true;

            try {
                const res = await api.auth.login(username, password);
                this.user = res.user;
                this.showNotification('Welcome back!', 'success');
                this.navigate('catalog');
            } catch (err) {
                this.showNotification(err.message, 'error');
            } finally {
                btn.textContent = 'Sign In';
                btn.disabled = false;
            }
        });
    },

    async loadCatalog() {
        const grid = document.getElementById('catalog-grid');
        grid.innerHTML = '<p>Loading latest catalog...</p>';
        try {
            const books = await api.books.getAll();
            grid.innerHTML = '';
            books.forEach(book => {
                const clone = this.tplBookCard.content.cloneNode(true);
                clone.querySelector('img').src = book.cover_url || 'https://via.placeholder.com/300x450?text=No+Cover';
                clone.querySelector('.book-title').textContent = book.title;
                clone.querySelector('.book-author').textContent = book.author;
                
                const badge = clone.querySelector('.book-badge');
                if (book.available_copies > 0) {
                    badge.textContent = `${book.available_copies} Available`;
                } else {
                    badge.textContent = 'Out of Stock';
                    badge.classList.add('unavailable');
                }

                clone.querySelector('.btn-details').addEventListener('click', () => {
                    this.navigate('details', { id: book.id });
                });

                grid.appendChild(clone);
            });
        } catch (err) {
            grid.innerHTML = '<p>Error loading catalog. Please try again later.</p>';
            this.showNotification(err.message, 'error');
        }
    },

    async loadBookDetails(id) {
        try {
            const book = await api.books.getById(id);
            const history = await api.borrow.getHistory();
            const activeBorrow = history.find(b => b.book_id == id && b.status === 'borrowed');

            document.querySelector('.detail-cover').src = book.cover_url || 'https://via.placeholder.com/400x600?text=No+Cover';
            document.querySelector('.detail-title').textContent = book.title;
            document.querySelector('.detail-author').textContent = `By ${book.author}`;
            document.querySelector('.total-val').textContent = book.total_copies;
            document.querySelector('.avail-val').textContent = book.available_copies;
            document.querySelector('.detail-desc').textContent = book.description;

            const btnBorrow = document.querySelector('.btn-borrow');
            const btnReturn = document.querySelector('.btn-return');
            const statusMsg = document.querySelector('.status-message');

            if (activeBorrow) {
                btnReturn.style.display = 'inline-block';
                statusMsg.textContent = 'You are currently borrowing this book.';
                statusMsg.className = 'status-message borrowed';
                
                btnReturn.onclick = async () => {
                    try {
                        const btn = btnReturn;
                        btn.disabled = true;
                        btn.textContent = 'Returning...';
                        await api.borrow.returnBook(id);
                        this.showNotification(`Returned "${book.title}" successfully`, 'success');
                        this.loadBookDetails(id); 
                    } catch(err) {
                        this.showNotification(err.message, 'error');
                    }
                };
            } else {
                if (book.available_copies > 0) {
                    btnBorrow.style.display = 'inline-block';
                    btnBorrow.onclick = async () => {
                        try {
                            const btn = btnBorrow;
                            btn.disabled = true;
                            btn.textContent = 'Borrowing...';
                            await api.borrow.borrowBook(id);
                            this.showNotification(`Borrowed "${book.title}" successfully`, 'success');
                            this.loadBookDetails(id); 
                        } catch(err) {
                            this.showNotification(err.message, 'error');
                        }
                    };
                } else {
                    statusMsg.textContent = 'This book is currently unavailable.';
                    statusMsg.className = 'status-message unavailable';
                }
            }
        } catch (err) {
            this.showNotification(err.message, 'error');
        }
    },

    async loadProfile() {
        document.getElementById('user-initial').textContent = this.user.username.charAt(0);
        document.getElementById('user-fullname').textContent = this.user.full_name;
        document.getElementById('user-handle').textContent = `@${this.user.username}`;
        
        const listContainer = document.getElementById('history-list');
        listContainer.innerHTML = '<p>Loading history...</p>';

        try {
            const history = await api.borrow.getHistory();
            listContainer.innerHTML = '';
            
            if (history.length === 0) {
                listContainer.innerHTML = '<p class="text-muted" style="color:#8b949e;">No library history found.</p>';
                return;
            }

            history.forEach(item => {
                const clone = this.tplHistoryItem.content.cloneNode(true);
                clone.querySelector('img').src = item.cover_url;
                clone.querySelector('.hist-title').textContent = item.title;
                clone.querySelector('.hist-author').textContent = item.author;
                
                const borrowDate = new Date(item.borrow_date).toLocaleDateString();
                const returnText = item.return_date ? `Returned: ${new Date(item.return_date).toLocaleDateString()}` : 'Not returned yet';
                clone.querySelector('.hist-dates').textContent = `Borrowed: ${borrowDate} | ${returnText}`;
                
                const statusBadge = clone.querySelector('.hist-status');
                statusBadge.textContent = item.status;
                statusBadge.classList.add(item.status);

                listContainer.appendChild(clone);
            });
        } catch (err) {
            listContainer.innerHTML = '<p>Error loading history.</p>';
        }
    },

    showNotification(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `<span>${message}</span>`;
        
        this.$notifications.appendChild(toast);
        
        setTimeout(() => {
            toast.style.animation = 'slideOut 0.3s ease-in forwards';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
};

document.addEventListener('DOMContentLoaded', () => {
    app.init();
});
