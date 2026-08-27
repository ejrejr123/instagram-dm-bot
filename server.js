require('dotenv').config();
const express = require('express');
const axios = require('axios');

const { getKeywordMatch } = require('./lib/matcher');
const { canSend, recordSend } = require('./lib/rateLimiter');
const { alreadyReplied, markReplied } = require('./lib/storage');
const { varyMessage } = require('./lib/messageVariation');

const app = express();
app.use(express.json());

const {
  VERIFY_TOKEN,
  IG_USER_ID,
  PAGE_ACCESS_TOKEN,
  GRAPH_API_VERSION = 'v21.0',
  PORT = 3000,
} = process.env;

// ---- 1. 웹훅 검증 (Meta가 앱 등록 시 1회 호출) ----
app.get('/webhook', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('[webhook] 검증 성공');
    return res.status(200).send(challenge);
  }
  return res.sendStatus(403);
});

// ---- 2. 댓글 이벤트 수신 ----
app.post('/webhook', async (req, res) => {
  // Meta는 응답이 늦으면 재전송하므로 먼저 200을 반환하고 처리는 비동기로 진행
  res.sendStatus(200);

  try {
    const entries = req.body.entry || [];
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        if (change.field !== 'comments') continue;
        await handleComment(change.value);
      }
    }
  } catch (err) {
    console.error('[webhook] 처리 중 오류', err);
  }
});

async function handleComment(comment) {
  const commentId = comment.id;
  const text = comment.text || '';
  const fromId = comment.from?.id;

  if (!commentId || !text) return;

  // Meta 정책: 댓글 1개당 private reply 1회만 가능 (중복 호출 방지)
  if (await alreadyReplied(commentId)) {
    console.log(`[skip] ${commentId} 이미 응답 완료`);
    return;
  }

  const matched = getKeywordMatch(text);
  if (!matched) return; // 등록된 키워드가 없으면 무시

  // 스팸 방지: 발신자별 쿨다운 + 시간당 전체 발송 상한
  if (fromId && !canSend(fromId)) {
    console.log(`[skip] ${fromId} rate limit 초과`);
    return;
  }

  const message = await varyMessage(matched.message);

  try {
    await sendPrivateReply(commentId, message);
    await markReplied(commentId);
    if (fromId) recordSend(fromId);
  } catch (err) {
    console.error(`[send 실패] comment=${commentId}`, err.response?.data || err.message);
  }
}

async function sendPrivateReply(commentId, text) {
  const url = `https://graph.instagram.com/${GRAPH_API_VERSION}/${IG_USER_ID}/messages`;
  await axios.post(
    url,
    { recipient: { comment_id: commentId }, message: { text } },
    { headers: { Authorization: `Bearer ${PAGE_ACCESS_TOKEN}` } }
  );
  console.log(`[전송 완료] comment=${commentId}`);
}

app.listen(PORT, () => console.log(`서버 실행 중: http://localhost:${PORT}`));
