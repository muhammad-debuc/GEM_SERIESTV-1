const translations = {
    ru: {
        home: 'Главная',
        shorts: 'Shorts',
        subscriptions: 'Подписки',
        library: 'Библиотека',
        subscribe: 'Подписаться',
        subscribers: 'подписчиков',
        all: 'Все',
        series: 'Сериалы',
        movies: 'Фильмы',
        new: 'Новинки',
        searchPlaceholder: 'Поиск видео...',
        views: 'просмотров',
        channelDesc: '🎥 GEM SERIES TV - Олами сериал дар дасти шумо! Ҳар рӯз филмҳои ҷолиб, сериалҳои ошиқона ва қиссаҳои туркӣ бо дубляжи форсӣ!'
    },
    tj: {
        home: 'Асосӣ',
        shorts: 'Видеои кӯтоҳ',
        subscriptions: 'Обуна',
        library: 'Китобхона',
        subscribe: 'Обуна шудан',
        subscribers: 'обунашуда',
        all: 'Ҳама',
        series: 'Сериалҳо',
        movies: 'Филмҳо',
        new: 'Навгиҳо',
        searchPlaceholder: 'Ҷустуҷӯи видео...',
        views: 'тамошо',
        channelDesc: '🎥 GEM SERIES TV - Дунёи сериал дар дасти шумо! Ҳар рӯз филмҳои ҷолиб, сериалҳои ошиқона ва қиссаҳои туркӣ бо дубляжи форсӣ!'
    }
};

let currentLang = 'ru';
let allVideos = [];
let currentVideoPlayer = null;
let currentFilter = 'all';

const CHANNEL_USERNAME = 'GEM_SERIESTv';

const videoColors = [
    '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#3B82F6', 
    '#EF4444', '#6366F1', '#14B8A6', '#F97316', '#8B5CF6'
];

function generateThumbnailColor(index) {
    return videoColors[index % videoColors.length];
}

async function loadTelegramChannelPosts() {
    const videosGrid = document.getElementById('videosGrid');
    const loading = document.getElementById('loading');
    
    loading.style.display = 'flex';
    videosGrid.innerHTML = '';
    
    try {
        const response = await fetch('/api/videos');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (!data || !data.videos || !Array.isArray(data.videos)) {
            throw new Error('Некорректный формат данных');
        }
        
        if (data.videos.length === 0) {
            throw new Error('Нет доступных видео');
        }
        
        console.log(`✅ Загружено ${data.videos.length} видео из источника: ${data.source}`);
        
        allVideos = data.videos.map((video, index) => {
            const videoId = video.postId || video.id || index + 1;
            return {
                id: videoId,
                postId: videoId,
                title: video.title || `Видео ${videoId}`,
                thumbnail: video.thumbnail || '',
                thumbnailColor: generateThumbnailColor(index),
                description: video.description || '',
                date: formatDate(video.pubDate || new Date().toISOString()),
                link: video.link || `https://t.me/${CHANNEL_USERNAME}/${videoId}`,
                isVIP: video.isVIP || false
            };
        });
        
        applyFilter(currentFilter);
        
    } catch (error) {
        console.error('Ошибка загрузки видео:', error.message || error);
        allVideos = [];
        videosGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">
                <p>⚠️ ${currentLang === 'ru' ? 'Не удалось загрузить видео' : 'Видеоро бор карда нашуд'}</p>
                <p style="font-size: 14px; margin-top: 8px;">
                    ${currentLang === 'ru' ? 'Попробуйте обновить страницу' : 'Саҳифаро аз нав бор кунед'}
                </p>
                <p style="font-size: 12px; margin-top: 8px; color: var(--text-secondary); opacity: 0.7;">
                    ${error.message}
                </p>
            </div>
        `;
    } finally {
        loading.style.display = 'none';
    }
}

function formatDate(dateString) {
    try {
        const date = new Date(dateString);
        const now = new Date();
        const diffTime = Math.abs(now - date);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        if (diffDays < 1) return currentLang === 'ru' ? 'сегодня' : 'имрӯз';
        if (diffDays === 1) return currentLang === 'ru' ? 'вчера' : 'дирӯз';
        if (diffDays < 7) return `${diffDays} ${currentLang === 'ru' ? 'дней назад' : 'рӯз пеш'}`;
        if (diffDays < 30) {
            const weeks = Math.floor(diffDays / 7);
            return `${weeks} ${currentLang === 'ru' ? 'недель назад' : 'ҳафта пеш'}`;
        }
        const months = Math.floor(diffDays / 30);
        return `${months} ${currentLang === 'ru' ? 'месяцев назад' : 'моҳ пеш'}`;
    } catch {
        return currentLang === 'ru' ? 'недавно' : 'ба наздикӣ';
    }
}

function switchLanguage(lang) {
    currentLang = lang;
    const elements = document.querySelectorAll('[data-lang-ru]');
    
    elements.forEach(el => {
        const key = `lang-${lang}`;
        if (el.hasAttribute(`data-${key}`)) {
            el.textContent = el.getAttribute(`data-${key}`);
        }
    });
    
    const langBtn = document.getElementById('langBtn');
    langBtn.textContent = lang === 'ru' ? 'RU' : 'TJ';
    
    const searchInput = document.getElementById('searchInput');
    searchInput.placeholder = translations[lang].searchPlaceholder;
    
    renderVideos(allVideos);
}

function applyFilter(filter) {
    currentFilter = filter;
    let filtered = allVideos;
    
    if (filter === 'vip') {
        filtered = allVideos.filter(v => v.isVIP);
    }
    
    renderVideos(filtered);
}

function renderVideos(videos = allVideos) {
    const videosGrid = document.getElementById('videosGrid');
    videosGrid.innerHTML = '';
    
    if (videos.length === 0) {
        videosGrid.innerHTML = `
            <div style="grid-column: 1/-1; text-align: center; padding: 40px; color: var(--text-secondary);">
                ${currentLang === 'ru' ? 'Видео не найдены' : 'Видео ёфт нашуд'}
            </div>
        `;
        return;
    }
    
    videos.forEach(video => {
        const videoCard = document.createElement('div');
        videoCard.className = 'video-card';
        if (video.isVIP) {
            videoCard.classList.add('vip-card');
        }
        
        const vipBadge = video.isVIP 
            ? `<div class="vip-badge">🔒 VIP</div>` 
            : '';
        
        const hasThumbnail = video.thumbnail && video.thumbnail.startsWith('http');
        
        const thumbnailContent = hasThumbnail 
            ? `<img src="${video.thumbnail}" alt="${video.title}" loading="lazy" 
                    onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" 
                    style="width: 100%; height: 100%; object-fit: cover; position: absolute; top: 0; left: 0;">
               <div class="video-preview" style="display: none; position: relative; z-index: 1;">
                    <div class="preview-icon">
                        <svg viewBox="0 0 100 100" width="60" height="60">
                            <circle cx="50" cy="50" r="45" fill="rgba(255, 255, 255, 0.2)" stroke="white" stroke-width="2"/>
                            <polygon points="40,30 40,70 70,50" fill="white"/>
                        </svg>
                    </div>
                    <div class="preview-title">${video.title}</div>
               </div>`
            : `<div class="video-preview">
                    <div class="preview-icon">
                        <svg viewBox="0 0 100 100" width="60" height="60">
                            <circle cx="50" cy="50" r="45" fill="rgba(255, 255, 255, 0.2)" stroke="white" stroke-width="2"/>
                            <polygon points="40,30 40,70 70,50" fill="white"/>
                        </svg>
                    </div>
                    <div class="preview-title">${video.title}</div>
               </div>`;
        
        videoCard.innerHTML = `
            <div class="video-thumbnail" style="background-color: ${video.thumbnailColor};">
                ${thumbnailContent}
                ${vipBadge}
                <div class="play-overlay">
                    <svg viewBox="0 0 24 24" width="48" height="48">
                        <path d="M8 5v14l11-7z" fill="white"/>
                    </svg>
                </div>
            </div>
            <div class="video-info">
                <div class="video-avatar">
                    <svg viewBox="0 0 36 36" width="36" height="36">
                        <circle cx="18" cy="18" r="18" fill="${video.isVIP ? '#FFD700' : '#6B46C1'}"/>
                        <text x="18" y="24" font-size="14" fill="white" text-anchor="middle" font-family="Arial">GEM</text>
                    </svg>
                </div>
                <div class="video-details">
                    <div class="video-title">${video.title}</div>
                    <div class="video-channel">Gem Series Tv ${video.isVIP ? '⭐' : ''}</div>
                    <div class="video-stats">${video.date}</div>
                </div>
            </div>
        `;
        
        videoCard.addEventListener('click', () => {
            openVideoPlayer(video);
        });
        
        videosGrid.appendChild(videoCard);
    });
}

function openVideoPlayer(video) {
    const overlay = document.createElement('div');
    overlay.className = 'video-player-overlay';
    overlay.innerHTML = `
        <div class="player-header">
            <h3 style="color: white; margin: 0; flex: 1; font-size: 16px;">${video.title}</h3>
            <button class="close-player" onclick="closeVideoPlayer()">✕</button>
        </div>
        <div class="player-container" id="playerContainer">
            <div class="telegram-embed-wrapper" id="telegramEmbed"></div>
        </div>
        <div class="player-info">
            <p style="color: var(--text-secondary); text-align: center; margin: 0; padding: 16px;">
                ${currentLang === 'ru' ? 'Смотрите это видео в' : 'Тамошо кардани видео дар'} 
                <a href="${video.link}" target="_blank" style="color: var(--primary-color); text-decoration: none;">Telegram</a>
            </p>
        </div>
    `;
    
    document.body.appendChild(overlay);
    
    setTimeout(() => {
        overlay.classList.add('active');
        loadTelegramPost(video);
    }, 10);
    
    currentVideoPlayer = overlay;
}

function loadTelegramPost(video) {
    const embedContainer = document.getElementById('telegramEmbed');
    
    if (!embedContainer) return;
    
    const postId = video.postId || video.id;
    
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://telegram.org/js/telegram-widget.js?22';
    script.setAttribute('data-telegram-post', `${CHANNEL_USERNAME}/${postId}`);
    script.setAttribute('data-width', '100%');
    script.setAttribute('data-userpic', 'false');
    script.setAttribute('data-color', 'FF0000');
    script.setAttribute('data-dark', '1');
    
    embedContainer.appendChild(script);
}

function closeVideoPlayer() {
    if (currentVideoPlayer) {
        currentVideoPlayer.classList.remove('active');
        setTimeout(() => {
            currentVideoPlayer.remove();
            currentVideoPlayer = null;
        }, 300);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const searchBtn = document.querySelector('.search-btn');
    const searchContainer = document.getElementById('searchContainer');
    const searchClose = document.getElementById('searchClose');
    const searchInput = document.getElementById('searchInput');
    const langBtn = document.getElementById('langBtn');
    
    searchBtn.addEventListener('click', () => {
        searchContainer.style.display = 'flex';
        searchInput.focus();
    });
    
    searchClose.addEventListener('click', () => {
        searchContainer.style.display = 'none';
        searchInput.value = '';
        renderVideos(allVideos);
    });
    
    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.toLowerCase();
        const filtered = allVideos.filter(video => 
            video.title.toLowerCase().includes(query)
        );
        renderVideos(filtered);
    });
    
    langBtn.addEventListener('click', () => {
        const newLang = currentLang === 'ru' ? 'tj' : 'ru';
        switchLanguage(newLang);
    });
    
    const chips = document.querySelectorAll('.chip');
    chips.forEach(chip => {
        chip.addEventListener('click', () => {
            chips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
        });
    });
    
    const navTabs = document.querySelectorAll('.nav-tab');
    navTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            navTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            const tabType = tab.getAttribute('data-tab');
            if (tabType) {
                applyFilter(tabType);
            }
        });
    });
    
    const bottomNavItems = document.querySelectorAll('.bottom-nav-item');
    bottomNavItems.forEach(item => {
        item.addEventListener('click', () => {
            bottomNavItems.forEach(i => i.classList.remove('active'));
            item.classList.add('active');
        });
    });
    
    loadTelegramChannelPosts();
});

window.closeVideoPlayer = closeVideoPlayer;

console.log('🎥 GEM SERIES TV - Сайт успешно загружен!');
console.log('📺 Автоматическая загрузка видео из канала GEM_SERIESTv');
console.log('✅ Нажмите на любое видео для просмотра');
