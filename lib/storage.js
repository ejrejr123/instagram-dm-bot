// 댓글별 발송 여부를 파일에 기록한다 (Meta 정책상 댓글 1개당 1회만 발송 가능,
// 재시도 시 API가 거부하므로 중복 호출 자체를 막기 위함).
// 운영 규모가 커지면 SQLite/Postgres 등 DB로 교체 권장.

const fs = require('fs');
const path = require('path');

const FILE = path.join(__dirname, '../data/replied.json');

function load() {
  try {
    return JSON.parse(fs.readFileSync(FILE, 'utf-8'));
  } catch {
    return [];
  }
}

async function alreadyReplied(commentId) {
  return load().includes(commentId);
}

async function markReplied(commentId) {
  const list = load();
  list.push(commentId);
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(list));
}

module.exports = { alreadyReplied, markReplied };
