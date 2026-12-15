const express = require('express');
const cors = require('cors');
const axios = require('axios');
const db = require('./db');

const app = express();
app.use(cors());
app.use(express.json());

// 天气服务；未配置时保留本地默认显示。
const OPENWEATHER_API_KEY = process.env.OPENWEATHER_API_KEY?.trim();
let cachedWeather = { temp: 20, text: '晴' };

async function updateWeather() {
  try {
    const resp = await axios.get('https://api.openweathermap.org/data/2.5/weather', {
      params: {
        q: 'Chengdu',
        appid: OPENWEATHER_API_KEY,
        units: 'metric'
      }
    });
    const data = resp.data;
    cachedWeather = {
      temp: Math.round(data.main.temp),
      text: data.weather[0].description,
      humidity: data.main.humidity
    };
    console.log('天气更新成功:', cachedWeather);
  } catch (err) {
    console.error('天气获取失败，HTTP 状态:', err.response?.status ?? '无');
  }
}

if (OPENWEATHER_API_KEY) {
  updateWeather();
  setInterval(updateWeather, 30 * 60 * 1000);
} else {
  console.warn('未设置 OPENWEATHER_API_KEY，实时天气已停用');
}


// 获取天气
app.get('/api/weather', (req, res) => {
  res.json(cachedWeather);
});

//获取所有留言
app.get('/api/messages', (req, res) => {
  const rows = db.prepare('SELECT * FROM messages ORDER BY id DESC').all();
  res.json(rows);
});

//添加留言
app.post('/api/messages', (req, res) => {
  const { content } = req.body;
  if (!content || !content.trim()) {
    return res.status(400).json({ error: '留言内容不能为空' });
  }
  const stmt = db.prepare('INSERT INTO messages (content) VALUES (?)');
  const info = stmt.run(content.trim());
  res.json({ id: info.lastInsertRowid, content: content.trim() });
});

//删除留言
app.delete('/api/messages/:id', (req, res) => {
  const { id } = req.params;
  const stmt = db.prepare('DELETE FROM messages WHERE id = ?');
  const info = stmt.run(id);
  if (info.changes === 0) {
    return res.status(404).json({ error: '留言不存在' });
  }
  res.json({ success: true });
});

//获取访客计数
app.get('/api/visitors', (req, res) => {
  const row = db.prepare('SELECT count FROM visitor_count WHERE id = 1').get();
  res.json({ count: row ? row.count : 0 });
});

//记录一次访客
app.post('/api/visitors', (req, res) => {
  db.prepare('UPDATE visitor_count SET count = count + 1 WHERE id = 1').run();
  const row = db.prepare('SELECT count FROM visitor_count WHERE id = 1').get();
  console.log('访客+1，当前累计:', row.count);
  res.json({ count: row.count });
});


const PORT = 3000;
app.listen(PORT, () => {
  console.log(`后端服务已启动，端口: ${PORT}`);
});
