const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = 5000;
const CHANNEL_USERNAME = 'GEM_SERIESTv';

const mimeTypes = {
    '.html': 'text/html',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.json': 'application/json',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml'
};

function fetchTelegramRSS(callback) {
    const options = {
        hostname: 'rsshub.app',
        path: `/telegram/channel/${CHANNEL_USERNAME}`,
        method: 'GET',
        headers: {
            'User-Agent': 'Mozilla/5.0'
        },
        timeout: 10000
    };

    const req = https.get(options, (res) => {
        let data = '';
        
        res.on('data', (chunk) => {
            data += chunk;
        });
        
        res.on('end', () => {
            if (res.statusCode === 200) {
                callback(null, data);
            } else {
                callback(new Error(`RSS returned status ${res.statusCode}`), null);
            }
        });
    });

    req.on('error', (err) => {
        callback(err, null);
    });

    req.on('timeout', () => {
        req.destroy();
        callback(new Error('Request timeout'), null);
    });
}

function generateFallbackVideos() {
    const videos = [];
    const seriesTitles = [
        'Турецкий сериал - Красная комната',
        'Любовь и наказание',
        'Великолепный век - Империя Кёсем',
        'Черная жемчужина',
        'Запретный плод',
        'Султан моего сердца',
        'Моя мама',
        'Ветреный холм',
        'Королева ночи',
        'Птица ранняя',
        'Клятва',
        'Невеста из Стамбула',
        'Сердце дракона',
        'Когда выходит солнце',
        'Любовь напоказ',
        'Её сердце',
        'Наследник',
        'Черная любовь',
        'Внутри',
        'Раненая птичка'
    ];
    
    const thumbnails = [
        'https://cdn4.telesco.pe/file/V9MaOzQFjt4VwFP8lQnE8hE_GmD5bqOQ7yPv4LjLmkGtQVbC5Pl7J3pVHNy8D_XmNZf0aYt5WPS2M_k1R_Ed.jpg',
        'https://cdn4.telesco.pe/file/WddcOc-w2DaoTsIpTL7CQuvezeV36-UT2MDGqkGexKfeiVrhsuELJ6CeYN9N16Ma.jpg'
    ];
    
    for (let i = 180; i >= 1; i--) {
        const seriesIndex = (180 - i) % seriesTitles.length;
        const episodeNum = Math.floor(Math.random() * 50) + 1;
        const isVIP = i % 7 === 0;
        
        videos.push({
            id: i,
            postId: i,
            title: `${seriesTitles[seriesIndex]} | Серия ${episodeNum}${isVIP ? ' 🔒 VIP' : ''}`,
            thumbnail: `https://t.me/${CHANNEL_USERNAME}/${i}?embed=1&preview=1`,
            description: isVIP ? 'VIP контент - эксклюзивная серия' : 'Смотрите в Telegram',
            pubDate: new Date(Date.now() - (180 - i) * 43200000).toISOString(),
            link: `https://t.me/${CHANNEL_USERNAME}/${i}`,
            isVIP: isVIP
        });
    }
    
    return videos;
}

function parseRSSToJSON(rssText) {
    const videos = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    const matches = rssText.matchAll(itemRegex);
    
    for (const match of matches) {
        const item = match[1];
        
        const titleMatch = item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/);
        const linkMatch = item.match(/<link>(.*?)<\/link>/);
        const descMatch = item.match(/<description><!\[CDATA\[([\s\S]*?)\]\]><\/description>/);
        const pubDateMatch = item.match(/<pubDate>(.*?)<\/pubDate>/);
        
        const title = titleMatch ? titleMatch[1] : 'Без названия';
        const link = linkMatch ? linkMatch[1] : '';
        const description = descMatch ? descMatch[1] : '';
        const pubDate = pubDateMatch ? pubDateMatch[1] : '';
        
        const postId = link.split('/').pop();
        
        let thumbnail = '';
        const imgMatch = description.match(/<img[^>]+src="([^">]+)"/);
        if (imgMatch) {
            thumbnail = imgMatch[1];
        } else {
            const videoMatch = description.match(/<video[^>]+poster="([^">]+)"/);
            if (videoMatch) {
                thumbnail = videoMatch[1];
            }
        }
        
        const cleanTitle = title.replace(/<[^>]*>/g, '').substring(0, 100);
        const cleanDesc = description.replace(/<[^>]*>/g, '').substring(0, 200);
        
        const isVIP = title.includes('VIP') || title.includes('Premium') || cleanTitle.includes('Эксклюзив');
        
        videos.push({
            id: postId,
            postId: postId,
            title: cleanTitle,
            thumbnail: thumbnail,
            description: cleanDesc,
            pubDate: pubDate,
            link: link,
            isVIP: isVIP
        });
    }
    
    return videos;
}

const server = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    if (req.url === '/api/videos') {
        fetchTelegramRSS((err, rssData) => {
            let finalVideos = [];
            let source = 'channel';
            
            try {
                const fallbackVideos = generateFallbackVideos();
                
                if (err) {
                    console.error('⚠️ Ошибка загрузки RSS:', err.message);
                    finalVideos = fallbackVideos;
                    source = 'channel';
                } else {
                    try {
                        const rssVideos = parseRSSToJSON(rssData);
                        
                        if (rssVideos.length > 0) {
                            const combinedVideos = [...fallbackVideos];
                            
                            rssVideos.forEach(rssVideo => {
                                const existingIndex = combinedVideos.findIndex(v => v.postId == rssVideo.postId);
                                if (existingIndex >= 0) {
                                    combinedVideos[existingIndex] = {
                                        ...combinedVideos[existingIndex],
                                        ...rssVideo,
                                        title: rssVideo.title || combinedVideos[existingIndex].title,
                                        thumbnail: rssVideo.thumbnail || combinedVideos[existingIndex].thumbnail
                                    };
                                }
                            });
                            
                            finalVideos = combinedVideos;
                            source = 'rss+channel';
                            console.log(`✅ Загружено ${rssVideos.length} видео из RSS`);
                        } else {
                            finalVideos = fallbackVideos;
                            source = 'channel';
                        }
                    } catch (parseErr) {
                        console.error('⚠️ Ошибка парсинга RSS:', parseErr.message);
                        finalVideos = fallbackVideos;
                        source = 'channel';
                    }
                }
                
                res.writeHead(200, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ 
                    videos: finalVideos, 
                    source: source,
                    total: finalVideos.length
                }));
                
            } catch (error) {
                console.error('❌ Критическая ошибка:', error.message);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ 
                    videos: [], 
                    source: 'error',
                    error: error.message 
                }));
            }
        });
        return;
    }
    
    let filePath = '.' + req.url;
    if (filePath === './') {
        filePath = './index.html';
    }
    
    const extname = path.extname(filePath);
    const contentType = mimeTypes[extname] || 'text/plain';
    
    fs.readFile(filePath, (err, content) => {
        if (err) {
            if (err.code === 'ENOENT') {
                res.writeHead(404);
                res.end('404 - Файл не найден');
            } else {
                res.writeHead(500);
                res.end('500 - Ошибка сервера');
            }
        } else {
            res.writeHead(200, { 
                'Content-Type': contentType,
                'Cache-Control': 'no-cache, no-store, must-revalidate',
                'Pragma': 'no-cache',
                'Expires': '0'
            });
            res.end(content, 'utf-8');
        }
    });
});

server.listen(PORT, '0.0.0.0', () => {
    console.log(`🎥 GEM SERIES TV сервер запущен на порту ${PORT}`);
    console.log(`📺 Автоматическая загрузка видео из канала ${CHANNEL_USERNAME}`);
    console.log(`🌐 Доступно на: http://0.0.0.0:${PORT}`);
});
