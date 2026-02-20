/* ── CineSearch — script.js ── */

// ⚠️  OMDB gives 1000 free requests/day.
//     Get your own free key at: https://www.omdbapi.com/apikey.aspx
//     Replace the value below with your key.
const API_KEY = 'trilogy';  // demo key (limited)
const BASE    = 'https://www.omdbapi.com/';

// ── DOM ──
const searchInput   = document.getElementById('searchInput');
const typeFilter    = document.getElementById('typeFilter');
const searchBtn     = document.getElementById('searchBtn');
const idleState     = document.getElementById('idleState');
const loadingState  = document.getElementById('loadingState');
const errorState    = document.getElementById('errorState');
const errorMsg      = document.getElementById('errorMsg');
const resultsSection= document.getElementById('resultsSection');
const resultsInfo   = document.getElementById('resultsInfo');
const pageInfo      = document.getElementById('pageInfo');
const moviesGrid    = document.getElementById('moviesGrid');
const pagination    = document.getElementById('pagination');
const modal         = document.getElementById('modal');
const modalClose    = document.getElementById('modalClose');
const modalLoading  = document.getElementById('modalLoading');
const modalContent  = document.getElementById('modalContent');

// ── State ──
let currentQuery = '';
let currentType  = '';
let currentPage  = 1;
let totalResults = 0;
const RESULTS_PER_PAGE = 10; // OMDB returns 10 per page

// ── Helpers ──
function setState(which) {
  [idleState, loadingState, errorState, resultsSection].forEach(el => el.classList.add('hidden'));
  which.classList.remove('hidden');
}

function starsFrom(rating) {
  const n = parseFloat(rating) / 2; // out of 10 → out of 5
  const full = Math.round(n);
  return '★'.repeat(Math.min(full, 5)) + '☆'.repeat(Math.max(0, 5 - full));
}

function posterImg(url, title, cls) {
  if (url && url !== 'N/A') {
    return `<img src="${url}" alt="${title}" class="${cls}" loading="lazy" onerror="this.parentElement.innerHTML='<div class=\\'${cls === 'modal-poster' ? 'modal-no-poster' : 'no-poster'}\\'>🎬</div>'"/>`;
  }
  return `<div class="${cls === 'modal-poster' ? 'modal-no-poster' : 'no-poster'}">🎬</div>`;
}

// ── Search ──
async function search(query, type, page = 1) {
  currentQuery = query;
  currentType  = type;
  currentPage  = page;

  setState(loadingState);

  const params = new URLSearchParams({
    apikey: API_KEY,
    s: query,
    page,
    ...(type && { type }),
  });

  try {
    const res  = await fetch(`${BASE}?${params}`);
    const data = await res.json();

    if (data.Response === 'False') {
      errorMsg.textContent = data.Error || 'No results found.';
      setState(errorState);
      return;
    }

    totalResults = parseInt(data.totalResults, 10);
    const totalPages = Math.ceil(totalResults / RESULTS_PER_PAGE);

    // Results bar
    const start = (page - 1) * RESULTS_PER_PAGE + 1;
    const end   = Math.min(page * RESULTS_PER_PAGE, totalResults);
    resultsInfo.innerHTML = `Showing <strong>${start}–${end}</strong> of <strong>${totalResults}</strong> results for "<strong>${query}</strong>"`;
    pageInfo.textContent  = `Page ${page} of ${totalPages}`;

    // Render cards
    moviesGrid.innerHTML = data.Search.map((m, i) => `
      <div class="card" data-id="${m.imdbID}" style="animation-delay:${i * 0.03}s">
        ${posterImg(m.Poster, m.Title, 'card-poster')}
        <div class="card-body">
          <div class="card-title">${m.Title}</div>
          <div class="card-meta">
            <span class="card-year">${m.Year}</span>
            <span class="card-type">${m.Type}</span>
          </div>
        </div>
      </div>
    `).join('');

    // Pagination
    renderPagination(page, totalPages);

    setState(resultsSection);

    // Card click → modal
    moviesGrid.querySelectorAll('.card').forEach(card => {
      card.addEventListener('click', () => openModal(card.dataset.id));
    });

  } catch (err) {
    errorMsg.textContent = 'Network error. Check your connection.';
    setState(errorState);
  }
}

// ── Pagination ──
function renderPagination(current, total) {
  if (total <= 1) { pagination.innerHTML = ''; return; }

  const pages = getPageNumbers(current, total);
  pagination.innerHTML = `
    <button class="pg-btn" id="pgPrev" ${current === 1 ? 'disabled' : ''}>‹ Prev</button>
    ${pages.map(p =>
      p === '…'
        ? `<span class="pg-dots">…</span>`
        : `<button class="pg-btn ${p === current ? 'active' : ''}" data-page="${p}">${p}</button>`
    ).join('')}
    <button class="pg-btn" id="pgNext" ${current === total ? 'disabled' : ''}>Next ›</button>
  `;

  pagination.querySelector('#pgPrev')?.addEventListener('click', () => search(currentQuery, currentType, current - 1));
  pagination.querySelector('#pgNext')?.addEventListener('click', () => search(currentQuery, currentType, current + 1));

  pagination.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => search(currentQuery, currentType, parseInt(btn.dataset.page)));
  });
}

function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [];
  if (current <= 4) {
    pages.push(1, 2, 3, 4, 5, '…', total);
  } else if (current >= total - 3) {
    pages.push(1, '…', total - 4, total - 3, total - 2, total - 1, total);
  } else {
    pages.push(1, '…', current - 1, current, current + 1, '…', total);
  }
  return pages;
}

// ── Modal ──
async function openModal(imdbID) {
  modal.classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  modalContent.innerHTML = '';
  modalLoading.classList.remove('hidden');

  try {
    const res  = await fetch(`${BASE}?apikey=${API_KEY}&i=${imdbID}&plot=full`);
    const m    = await res.json();

    modalLoading.classList.add('hidden');

    if (m.Response === 'False') {
      modalContent.innerHTML = `<p style="padding:40px;color:var(--muted)">Could not load details.</p>`;
      return;
    }

    const rating = m.imdbRating !== 'N/A' ? m.imdbRating : null;

    modalContent.innerHTML = `
      <div class="modal-inner">
        <div class="modal-poster-wrap">
          ${posterImg(m.Poster, m.Title, 'modal-poster')}
        </div>
        <div class="modal-details">
          <h2 class="modal-title">${m.Title}</h2>

          <div class="modal-tags">
            ${m.Year !== 'N/A'    ? `<span class="modal-tag">📅 ${m.Year}</span>` : ''}
            ${m.Runtime !== 'N/A' ? `<span class="modal-tag">⏱ ${m.Runtime}</span>` : ''}
            ${m.Rated !== 'N/A'   ? `<span class="modal-tag">${m.Rated}</span>` : ''}
            ${m.Type !== 'N/A'    ? `<span class="modal-tag" style="text-transform:capitalize">${m.Type}</span>` : ''}
          </div>

          ${rating ? `
          <div class="modal-rating">
            <span class="stars">${starsFrom(rating)}</span>
            <span class="rating-val">${rating}</span>
            <span class="rating-count">/ 10 IMDb</span>
          </div>` : ''}

          ${m.Genre !== 'N/A' ? `
          <div class="modal-tags">
            ${m.Genre.split(',').map(g => `<span class="modal-tag" style="border-color:#444;color:#aaa">${g.trim()}</span>`).join('')}
          </div>` : ''}

          ${m.Plot !== 'N/A' ? `<p class="modal-plot">${m.Plot}</p>` : ''}

          <div class="modal-info-grid">
            ${infoItem('Director', m.Director)}
            ${infoItem('Cast', m.Actors)}
            ${infoItem('Language', m.Language)}
            ${infoItem('Country', m.Country)}
            ${infoItem('Box Office', m.BoxOffice)}
            ${infoItem('Awards', m.Awards)}
          </div>
        </div>
      </div>
    `;
  } catch {
    modalLoading.classList.add('hidden');
    modalContent.innerHTML = `<p style="padding:40px;color:var(--muted)">Network error.</p>`;
  }
}

function infoItem(label, val) {
  if (!val || val === 'N/A') return '';
  return `<div class="info-item"><span class="info-label">${label}</span><span class="info-val">${val}</span></div>`;
}

function closeModal() {
  modal.classList.add('hidden');
  document.body.style.overflow = '';
}

// ── Events ──
searchBtn.addEventListener('click', () => {
  const q = searchInput.value.trim();
  if (q) search(q, typeFilter.value);
});

searchInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    const q = searchInput.value.trim();
    if (q) search(q, typeFilter.value);
  }
});

document.querySelectorAll('.sug').forEach(s => {
  s.addEventListener('click', () => {
    searchInput.value = s.dataset.q;
    search(s.dataset.q, '');
  });
});

modalClose.addEventListener('click', closeModal);
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });