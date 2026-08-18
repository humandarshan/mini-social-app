const API = '/api';
let state = {
  token: localStorage.getItem('token') || null,
  me: JSON.parse(localStorage.getItem('me') || 'null'),
  feedMode: 'all',
  view: 'feed' // 'feed' | 'explore' | 'profile'
};

// ---------- API helper ----------
async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
  const res = await fetch(API + path, { ...opts, headers });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  setTimeout(() => t.classList.add('hidden'), 2500);
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function timeAgo(iso) {
  const diff = (Date.now() - new Date(iso)) / 1000;
  if (diff < 60) return 'just now';
  if (diff < 3600) return Math.floor(diff / 60) + 'm ago';
  if (diff < 86400) return Math.floor(diff / 3600) + 'h ago';
  return Math.floor(diff / 86400) + 'd ago';
}

// ---------- Auth ----------
function saveSession(token, user) {
  state.token = token;
  state.me = user;
  localStorage.setItem('token', token);
  localStorage.setItem('me', JSON.stringify(user));
}

function logout() {
  state.token = null;
  state.me = null;
  localStorage.removeItem('token');
  localStorage.removeItem('me');
  render();
}

document.getElementById('login-form').addEventListener('submit', async e => {
  e.preventDefault();
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  const errEl = document.getElementById('login-error');
  errEl.textContent = '';
  try {
    const { token, user } = await api('/auth/login', { method: 'POST', body: JSON.stringify({ username, password }) });
    saveSession(token, user);
    render();
  } catch (err) { errEl.textContent = err.message; }
});

document.getElementById('register-form').addEventListener('submit', async e => {
  e.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const password = document.getElementById('reg-password').value;
  const bio = document.getElementById('reg-bio').value.trim();
  const errEl = document.getElementById('register-error');
  errEl.textContent = '';
  try {
    const { token, user } = await api('/auth/register', { method: 'POST', body: JSON.stringify({ username, email, password, bio }) });
    saveSession(token, user);
    render();
  } catch (err) { errEl.textContent = err.message; }
});

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const tab = btn.dataset.tab;
    document.getElementById('login-form').classList.toggle('hidden', tab !== 'login');
    document.getElementById('register-form').classList.toggle('hidden', tab !== 'register');
  });
});

// ---------- Post composer ----------
document.getElementById('post-form').addEventListener('submit', async e => {
  e.preventDefault();
  const content = document.getElementById('post-content').value.trim();
  const imageUrl = document.getElementById('post-image').value.trim();
  if (!content) return;
  try {
    await api('/posts', { method: 'POST', body: JSON.stringify({ content, imageUrl: imageUrl || null }) });
    document.getElementById('post-content').value = '';
    document.getElementById('post-image').value = '';
    loadFeed();
  } catch (err) { toast(err.message); }
});

// ---------- Sidebar nav ----------
document.querySelectorAll('.side-link[data-feed]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.side-link').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.feedMode = btn.dataset.feed;
    state.view = 'feed';
    document.getElementById('feed-title').textContent = state.feedMode === 'all' ? 'Global Feed' : 'Following Feed';
    loadFeed();
    renderRightCol();
  });
});
document.querySelector('.side-link[data-view="explore"]').addEventListener('click', () => {
  document.querySelectorAll('.side-link').forEach(b => b.classList.remove('active'));
  document.querySelector('.side-link[data-view="explore"]').classList.add('active');
  state.view = 'explore';
  renderRightCol();
});

// ---------- Feed rendering ----------
async function loadFeed() {
  const list = document.getElementById('posts-list');
  list.innerHTML = '<div class="empty-state">Loading…</div>';
  try {
    const posts = await api(`/posts${state.feedMode === 'following' ? '?feed=following' : ''}`);
    if (!posts.length) {
      list.innerHTML = `<div class="empty-state">${state.feedMode === 'following' ? "No posts yet — follow some people!" : "No posts yet. Be the first to post!"}</div>`;
      return;
    }
    list.innerHTML = '';
    posts.forEach(p => list.appendChild(renderPostCard(p)));
  } catch (err) {
    list.innerHTML = `<div class="empty-state">${err.message}</div>`;
  }
}

function renderPostCard(post) {
  const el = document.createElement('div');
  el.className = 'post-card';
  const isMine = state.me && post.author && post.author.id === state.me.id;

  el.innerHTML = `
    <div class="post-header">
      <img src="${post.author?.avatarUrl || ''}" alt="">
      <div class="who">
        <b data-user="${post.author?.id}">${escapeHtml(post.author?.username || 'unknown')}</b>
        <span>${timeAgo(post.createdAt)}</span>
      </div>
    </div>
    <div class="post-content">${escapeHtml(post.content)}</div>
    ${post.imageUrl ? `<img class="post-image" src="${post.imageUrl}" alt="">` : ''}
    <div class="post-actions">
      <button class="like-btn ${post.likedByViewer ? 'liked' : ''}" data-id="${post.id}">
        ${post.likedByViewer ? '❤️' : '🤍'} <span class="like-count">${post.likeCount}</span>
      </button>
      <button class="comment-toggle" data-id="${post.id}">💬 <span class="comment-count">${post.commentCount}</span></button>
      ${isMine ? `<button class="delete-btn" data-id="${post.id}">🗑️ Delete</button>` : ''}
    </div>
    <div class="comments-block hidden" data-comments-for="${post.id}"></div>
  `;

  el.querySelector('.like-btn').addEventListener('click', () => toggleLike(post.id, el));
  el.querySelector('.comment-toggle').addEventListener('click', () => toggleComments(post.id, el));
  const delBtn = el.querySelector('.delete-btn');
  if (delBtn) delBtn.addEventListener('click', () => deletePost(post.id, el));
  const nameEl = el.querySelector('[data-user]');
  if (nameEl) nameEl.addEventListener('click', () => openProfile(post.author.id));

  return el;
}

async function toggleLike(postId, el) {
  if (!state.token) return toast('Log in to like posts');
  const btn = el.querySelector('.like-btn');
  const liked = btn.classList.contains('liked');
  try {
    const result = liked
      ? await api(`/posts/${postId}/like`, { method: 'DELETE' })
      : await api(`/posts/${postId}/like`, { method: 'POST' });
    btn.classList.toggle('liked', result.liked);
    btn.innerHTML = `${result.liked ? '❤️' : '🤍'} <span class="like-count">${result.likeCount}</span>`;
  } catch (err) { toast(err.message); }
}

async function deletePost(postId, el) {
  if (!confirm('Delete this post?')) return;
  try {
    await api(`/posts/${postId}`, { method: 'DELETE' });
    el.remove();
  } catch (err) { toast(err.message); }
}

async function toggleComments(postId, el) {
  const block = el.querySelector(`[data-comments-for="${postId}"]`);
  if (!block.classList.contains('hidden')) {
    block.classList.add('hidden');
    return;
  }
  block.classList.remove('hidden');
  block.innerHTML = 'Loading…';
  try {
    const comments = await api(`/posts/${postId}/comments`);
    block.innerHTML = comments.map(c => `
      <div class="comment-item">
        <img src="${c.author?.avatarUrl || ''}" alt="">
        <div class="bubble"><b>${escapeHtml(c.author?.username || 'unknown')}</b><br>${escapeHtml(c.content)}</div>
      </div>
    `).join('') || '<div style="color:#999;font-size:13px;">No comments yet.</div>';

    if (state.token) {
      const form = document.createElement('form');
      form.className = 'comment-form';
      form.innerHTML = `<input type="text" placeholder="Write a comment…" required><button type="submit">Send</button>`;
      form.addEventListener('submit', async e => {
        e.preventDefault();
        const input = form.querySelector('input');
        const content = input.value.trim();
        if (!content) return;
        try {
          await api(`/posts/${postId}/comments`, { method: 'POST', body: JSON.stringify({ content }) });
          input.value = '';
          toggleComments(postId, el); toggleComments(postId, el); // refresh
          const countEl = el.querySelector('.comment-count');
          countEl.textContent = parseInt(countEl.textContent) + 1;
        } catch (err) { toast(err.message); }
      });
      block.appendChild(form);
    }
  } catch (err) {
    block.innerHTML = err.message;
  }
}

// ---------- Right column: explore / profile ----------
async function renderRightCol() {
  const col = document.getElementById('right-col');
  if (state.view === 'explore') {
    col.innerHTML = `
      <div class="panel">
        <h4>Explore Users</h4>
        <input type="text" id="user-search" class="search-box" placeholder="Search by username…">
        <div id="explore-list"></div>
      </div>`;
    const search = document.getElementById('user-search');
    search.addEventListener('input', () => loadExplore(search.value));
    loadExplore('');
  } else {
    col.innerHTML = '';
  }
}

async function loadExplore(q) {
  const list = document.getElementById('explore-list');
  if (!list) return;
  list.innerHTML = 'Loading…';
  try {
    const users = await api(`/users${q ? '?q=' + encodeURIComponent(q) : ''}`);
    const others = users.filter(u => !state.me || u.id !== state.me.id);
    list.innerHTML = others.map(u => userRowHtml(u)).join('') || '<div style="color:#999;font-size:13px;">No users found.</div>';
    attachFollowHandlers(list);
    list.querySelectorAll('[data-user]').forEach(elx => elx.addEventListener('click', () => openProfile(elx.dataset.user)));
  } catch (err) { list.innerHTML = err.message; }
}

function userRowHtml(u) {
  const canFollow = state.token && (!state.me || u.id !== state.me.id);
  return `
    <div class="user-row">
      <div class="u-left" data-user="${u.id}">
        <img src="${u.avatarUrl}" alt="">
        <b>${escapeHtml(u.username)}</b>
      </div>
      ${canFollow ? `<button class="follow-btn ${u.isFollowing ? 'following' : ''}" data-id="${u.id}" data-following="${u.isFollowing}">${u.isFollowing ? 'Following' : 'Follow'}</button>` : ''}
    </div>`;
}

function attachFollowHandlers(container) {
  container.querySelectorAll('.follow-btn').forEach(btn => {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const following = btn.dataset.following === 'true';
      try {
        if (following) {
          await api(`/users/${id}/follow`, { method: 'DELETE' });
          btn.textContent = 'Follow'; btn.dataset.following = 'false'; btn.classList.remove('following');
        } else {
          await api(`/users/${id}/follow`, { method: 'POST' });
          btn.textContent = 'Following'; btn.dataset.following = 'true'; btn.classList.add('following');
        }
      } catch (err) { toast(err.message); }
    });
  });
}

async function openProfile(userId) {
  const col = document.getElementById('right-col');
  col.innerHTML = '<div class="panel">Loading…</div>';
  try {
    const user = await api(`/users/${userId}`);
    col.innerHTML = `
      <div class="panel" style="text-align:center;">
        <img src="${user.avatarUrl}" style="width:64px;height:64px;border-radius:50%;">
        <h4 style="margin:8px 0 2px;">${escapeHtml(user.username)}</h4>
        <p style="color:#7a7a90;font-size:12px;">${escapeHtml(user.bio || '')}</p>
        <div class="profile-stats">
          <div><b>${user.postCount}</b>Posts</div>
          <div><b>${user.followerCount}</b>Followers</div>
          <div><b>${user.followingCount}</b>Following</div>
        </div>
        <div id="profile-follow-slot" style="margin-top:10px;"></div>
      </div>`;
    if (state.token && state.me.id !== user.id) {
      const slot = document.getElementById('profile-follow-slot');
      slot.innerHTML = `<button class="follow-btn ${user.isFollowing ? 'following' : ''}" data-id="${user.id}" data-following="${user.isFollowing}">${user.isFollowing ? 'Following' : 'Follow'}</button>`;
      attachFollowHandlers(slot);
    }
  } catch (err) { col.innerHTML = `<div class="panel">${err.message}</div>`; }
}

// ---------- Profile card (sidebar) ----------
function renderMyProfileCard() {
  const card = document.getElementById('my-profile-card');
  if (!state.me) { card.innerHTML = ''; return; }
  card.innerHTML = `
    <img src="${state.me.avatarUrl}" alt="">
    <h3>${escapeHtml(state.me.username)}</h3>
    <p>${escapeHtml(state.me.bio || 'No bio yet')}</p>
  `;
}

// ---------- Nav bar ----------
function renderNav() {
  const nav = document.getElementById('nav-auth');
  if (state.me) {
    nav.innerHTML = `<span style="font-size:13px;color:#7a7a90;">Hi, ${escapeHtml(state.me.username)}</span> <button class="ghost" id="logout-btn">Log out</button>`;
    document.getElementById('logout-btn').addEventListener('click', logout);
  } else {
    nav.innerHTML = '';
  }
}

// ---------- Master render ----------
function render() {
  renderNav();
  if (!state.token || !state.me) {
    document.getElementById('auth-view').classList.remove('hidden');
    document.getElementById('app-view').classList.add('hidden');
    return;
  }
  document.getElementById('auth-view').classList.add('hidden');
  document.getElementById('app-view').classList.remove('hidden');
  renderMyProfileCard();
  loadFeed();
  renderRightCol();
}

render();
