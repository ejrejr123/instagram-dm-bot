const fs = require('fs');
const path = require('path');

const KEYWORDS_FILE = path.join(__dirname, '../config/keywords.json');

function loadKeywords() {
  const raw = fs.readFileSync(KEYWORDS_FILE, 'utf-8');
  return JSON.parse(raw);
}

// 댓글 텍스트에 등록된 키워드가 포함되어 있으면 해당 항목을 반환
function getKeywordMatch(commentText) {
  const keywords = loadKeywords();
  const normalized = commentText.trim().toLowerCase();
  return keywords.find((k) => normalized.includes(k.keyword.toLowerCase()));
}

module.exports = { getKeywordMatch };
