// 동일 문구를 반복 발송하면 스팸으로 간주될 위험이 있어(i-boss 기사 참고),
// 매 발송마다 Claude API로 표현을 자연스럽게 살짝 바꿔서 내보낸다.
// ANTHROPIC_API_KEY가 없으면 원문 그대로 발송한다(문구 변형은 선택 기능).

const Anthropic = require('@anthropic-ai/sdk');

let anthropic = null;
if (process.env.ANTHROPIC_API_KEY) {
  anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
}

async function varyMessage(baseMessage) {
  if (!anthropic) return baseMessage;

  try {
    const res = await anthropic.messages.create({
      model: process.env.CLAUDE_MODEL || 'claude-sonnet-5',
      max_tokens: 200,
      messages: [
        {
          role: 'user',
          content:
            '다음 안내 메시지의 의미와 URL/링크는 그대로 유지하면서, 표현만 자연스럽게 살짝 바꿔서 다시 써줘. ' +
            '메시지 텍스트만 출력하고 다른 설명은 붙이지 마.\n\n' +
            `"${baseMessage}"`,
        },
      ],
    });
    const text = res.content?.[0]?.text?.trim();
    return text || baseMessage;
  } catch (err) {
    console.error('[messageVariation] 실패, 원문으로 대체:', err.message);
    return baseMessage;
  }
}

module.exports = { varyMessage };
