// 메모리 기반 간단한 rate limiter.
// 서버 재시작 시 초기화됨 — 운영 규모가 커지면 Redis 등 외부 저장소로 교체 권장.
//
// 목적: 짧은 시간 내 동일/유사 메시지를 반복 발송하면 Meta가 스팸으로 간주할 수 있음
// (i-boss 기사 참고). 이를 막기 위한 최소한의 안전장치.

const lastSentAt = new Map(); // userId -> timestamp
const hourly = { count: 0, windowStart: Date.now() };

const COOLDOWN_MS = 60 * 60 * 1000; // 동일 발신자 1시간 쿨다운
// 시간당 전체 발송 상한. 계정을 처음 운영할 때는 훨씬 낮게(예: 10~20) 시작해서
// 문제가 없는지 지켜본 뒤 서서히 올리는 것을 권장.
const MAX_PER_HOUR = Number(process.env.MAX_PER_HOUR || 50);

function canSend(userId) {
  const now = Date.now();

  if (now - hourly.windowStart > 60 * 60 * 1000) {
    hourly.count = 0;
    hourly.windowStart = now;
  }
  if (hourly.count >= MAX_PER_HOUR) return false;

  const last = lastSentAt.get(userId);
  if (last && now - last < COOLDOWN_MS) return false;

  return true;
}

function recordSend(userId) {
  lastSentAt.set(userId, Date.now());
  hourly.count += 1;
}

module.exports = { canSend, recordSend };
