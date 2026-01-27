// api/insights/generate.js
// AI 인사이트 생성 API (Gemini 코드 포함)
// 변경 (2.5 Flash)
const GEMINI_API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-04-17:generateContent';

// ============================================
// Gemini API 호출
// ============================================
async function callGemini(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    return {
      ok: false,
      error: 'GEMINI_API_KEY 환경변수가 설정되지 않았습니다. Vercel 대시보드에서 설정해주세요.'
    };
  }

  try {
    const response = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 429) {
        return { ok: false, error: 'API 요청 한도를 초과했습니다. 잠시 후 다시 시도해주세요.' };
      }
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: 'API 키가 유효하지 않습니다. Vercel 환경변수를 확인해주세요.' };
      }
      return { ok: false, error: errorData.error?.message || `API 오류 (${response.status})` };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    
    if (!text) {
      return { ok: false, error: 'AI 응답을 받지 못했습니다. 다시 시도해주세요.' };
    }

    return { ok: true, text: text.trim() };

  } catch (error) {
    console.error('[Gemini API Error]', error);
    return { ok: false, error: '네트워크 오류가 발생했습니다. 인터넷 연결을 확인해주세요.' };
  }
}

// ============================================
// 프롬프트 생성
// ============================================
function buildValuationPrompt(inputs) {
  const {
    ticker,
    sector = '정보 없음',
    industry = '정보 없음',
    livePrice,
    liveAsOf,
    per, pbr, roe, roic, fcfYield, evEbitda, dividendYield
  } = inputs;

  const fmt = (val, decimals = 2) => {
    if (val === null || val === undefined || isNaN(val)) return 'N/A';
    return Number(val).toFixed(decimals);
  };
  
  const fmtPercent = (val) => {
    if (val === null || val === undefined || isNaN(val)) return 'N/A';
    return (Number(val) * 100).toFixed(2) + '%';
  };

  return `당신은 가치투자 전문 애널리스트입니다.

## 기업 정보
- 티커: ${ticker}
- 섹터: ${sector}
- 산업: ${industry}
- 현재가: $${fmt(livePrice)} (기준일: ${liveAsOf || 'N/A'})

## 밸류에이션 지표 (TTM)
- PER: ${fmt(per)}x
- PBR: ${fmt(pbr)}x
- ROE: ${fmtPercent(roe)}
- ROIC: ${fmtPercent(roic)}
- FCF Yield: ${fmtPercent(fcfYield)}
- EV/EBITDA: ${fmt(evEbitda)}x
- 배당수익률: ${fmtPercent(dividendYield)}

## 작성 요청
1. 밸류에이션 해석 (2~3문장): 현재 지표가 의미하는 바
2. 섹터/산업 맥락 (1~2문장): 해당 업종 특성 고려
3. 리스크/체크포인트 (1~2문장): 투자자가 확인할 사항
4. 한계점 (1문장): 이 분석의 제약 (TTM 왜곡 가능성 등)

⚠️ 매수/매도/관망 의견은 절대 제시하지 마세요.
한국어로 150~200단어 내외로 작성하세요.`;
}

// ============================================
// API 핸들러
// ============================================
export default async function handler(req, res) {
  // CORS 헤더
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: { message: 'POST 메서드만 허용됩니다.' } });
  }

  try {
    const { ticker, period, type, promptVersion, force, inputs } = req.body;

    if (!ticker) {
      return res.status(400).json({ ok: false, error: { message: 'ticker는 필수입니다.' } });
    }

    if (!inputs || typeof inputs !== 'object') {
      return res.status(400).json({ ok: false, error: { message: 'inputs 객체는 필수입니다.' } });
    }

    const cacheKey = `${ticker}::${period || 'latest'}::${type || 'valuation_summary'}::${promptVersion || 'v1'}`;

    // 프롬프트 생성 및 Gemini 호출
    const prompt = buildValuationPrompt({ ticker, ...inputs });
    const result = await callGemini(prompt);

    if (!result.ok) {
      return res.status(500).json({ ok: false, error: { message: result.error } });
    }

    const responseData = {
      Key: cacheKey,
      Ticker: ticker,
      Period: period || 'latest',
      Type: type || 'valuation_summary',
      PromptVersion: promptVersion || 'v1',
      Model: 'gemini-2.5-flash',
      AsOf: new Date().toISOString().split('T')[0],
      InputSnapshot: JSON.stringify(inputs),
      OutputText: result.text,
      Status: 'success'
    };

    return res.status(200).json({ ok: true, data: responseData, source: 'generated' });

  } catch (error) {
    console.error('[Insights Generate Error]', error);
    return res.status(500).json({ ok: false, error: { message: '서버 오류가 발생했습니다.' } });
  }
}
