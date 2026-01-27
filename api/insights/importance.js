// ============================================
// 섹터/산업별 중요 지표 AI 식별 API
// ============================================

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// 전체 지표 목록 (프론트엔드와 동기화)
const ALL_METRICS = {
  growth: ['revenueGrowth', 'epsGrowth', 'ebitGrowth', 'ebitdaGrowth'],
  profitability: ['grossMargin', 'operatingMargin', 'netProfitMargin', 'ebitdaMargin', 'roe', 'roa', 'roic'],
  efficiency: ['totalAssetTurnover', 'ppeTurnover', 'receivablesTurnover'],
  stability: ['debtToEquity', 'interestCoverage', 'leverageRatio'],
  cashflow: ['operatingCashFlow', 'freeCashFlow', 'fcfMargin'],
  valuation: ['per', 'pbr', 'earningsYield', 'fcfYield', 'evEbitda', 'eps', 'bps'],
  dupont: ['profitMarginDupont', 'assetTurnoverDupont', 'equityMultiplier', 'taxBurden', 'interestBurden'],
  advanced: ['croic', 'capexRatio', 'qualityOfEarnings', 'debtToEbitda', 'intangiblesRatio', 'cashRatio', 'roicWaccSpread'],
  dividend: ['dividendYield', 'dividendSpread', 'payoutRatio', 'dividendCoverage', 'ccr', 'dividendStreak']
};

// 지표 한글명 매핑
const METRIC_NAMES = {
  revenueGrowth: '매출 성장률',
  epsGrowth: 'EPS 성장률',
  ebitGrowth: 'EBIT 성장률',
  ebitdaGrowth: 'EBITDA 성장률',
  grossMargin: '매출총이익률',
  operatingMargin: '영업이익률',
  netProfitMargin: '순이익률',
  ebitdaMargin: 'EBITDA 마진',
  roe: 'ROE',
  roa: 'ROA',
  roic: 'ROIC',
  totalAssetTurnover: '총자산회전율',
  ppeTurnover: '유형자산회전율',
  receivablesTurnover: '매출채권회전율',
  debtToEquity: '부채비율',
  interestCoverage: '이자보상배율',
  leverageRatio: '차입금비율',
  operatingCashFlow: '영업현금흐름',
  freeCashFlow: 'FCF',
  fcfMargin: 'FCF 마진',
  per: 'PER',
  pbr: 'PBR',
  earningsYield: '이익수익률',
  fcfYield: 'FCF 수익률',
  evEbitda: 'EV/EBITDA',
  eps: 'EPS',
  bps: 'BPS',
  profitMarginDupont: '순이익률(듀폰)',
  assetTurnoverDupont: '자산회전율(듀폰)',
  equityMultiplier: '재무레버리지',
  taxBurden: '세금부담률',
  interestBurden: '이자부담률',
  croic: 'CROIC',
  capexRatio: 'Capex 비율',
  qualityOfEarnings: '이익의 질',
  debtToEbitda: 'Debt/EBITDA',
  intangiblesRatio: '무형자산 비율',
  cashRatio: '현금비율',
  roicWaccSpread: 'ROIC-WACC 스프레드',
  dividendYield: '시가배당률',
  dividendSpread: '배당 스프레드',
  payoutRatio: '배당성향',
  dividendCoverage: '배당 커버리지',
  ccr: '현금전환비율',
  dividendStreak: '배당 연속 증가'
};

// Gemini API 호출
async function callGemini(prompt) {
  try {
    const response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 2048 }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      return { ok: false, error: errorData.error?.message || response.statusText };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    return text ? { ok: true, text } : { ok: false, error: 'Empty response' };
  } catch (error) {
    console.error('[Gemini API Error]', error);
    return { ok: false, error: error.message };
  }
}

// 중요 지표 식별 프롬프트
function buildImportancePrompt(ticker, sector, industry, businessType, notes) {
  const allMetricsList = Object.values(ALL_METRICS).flat();
  const metricListText = allMetricsList.map(m => `- ${m}: ${METRIC_NAMES[m] || m}`).join('\n');

  return `당신은 섹터별 투자 분석 전문가입니다.

## 기업 정보
- 티커: ${ticker}
- 섹터: ${sector || '미지정'}
- 산업: ${industry || '미지정'}
- 사업유형: ${businessType || '미지정'} (B2B/B2C 등)
- 비고: ${notes || '없음'}

## 사용 가능한 지표 목록
${metricListText}

## 요청
위 기업의 **섹터와 산업 특성**을 고려하여, 투자 분석 시 **가장 중요한 지표 7~10개**를 선정해주세요.

## 응답 형식 (반드시 JSON만 출력)
{
  "importantMetrics": ["roic", "fcfMargin", "debtToEquity", ...],
  "reasoning": "해당 섹터에서 이 지표들이 중요한 이유 (2-3문장)"
}

## 섹터별 가이드라인 (참고)
- 기술/성장주: 매출성장률, ROIC, FCF마진 중요
- 금융: ROE, 이자보상배율, 부채비율 중요
- 유틸리티/리츠: 배당수익률, 배당커버리지, FCF 중요
- 제조/산업재: 자산회전율, 영업마진, Capex비율 중요
- 소비재: 매출성장률, 순이익률, 재고회전율 중요
- 에너지: FCF, 부채비율, 배당 지표 중요
- 헬스케어: R&D 투자, 매출성장률, 영업마진 중요

JSON만 출력하세요. 다른 텍스트는 포함하지 마세요.`;
}

// JSON 파싱 헬퍼
function parseJsonResponse(text) {
  try {
    let cleaned = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    return JSON.parse(cleaned);
  } catch (e) {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch (e2) {
        return null;
      }
    }
    return null;
  }
}

// API 핸들러
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method not allowed' });

  if (!GEMINI_API_KEY) {
    return res.status(500).json({ ok: false, error: 'AI 서비스가 설정되지 않았습니다.' });
  }

  try {
    const { ticker, sector, industry, businessType, notes } = req.body;

    if (!ticker) {
      return res.status(400).json({ ok: false, error: '티커가 필요합니다.' });
    }

    const prompt = buildImportancePrompt(ticker, sector, industry, businessType, notes);
    const result = await callGemini(prompt);

    if (!result.ok) {
      // 폴백: 기본 중요 지표 반환
      return res.status(200).json({
        ok: true,
        data: {
          ticker,
          sector: sector || 'unknown',
          industry: industry || 'unknown',
          importantMetrics: ['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage'],
          reasoning: 'AI 응답 실패로 기본 지표를 표시합니다.',
          isDefault: true
        }
      });
    }

    const parsed = parseJsonResponse(result.text);
    
    if (!parsed || !Array.isArray(parsed.importantMetrics)) {
      return res.status(200).json({
        ok: true,
        data: {
          ticker,
          sector: sector || 'unknown',
          industry: industry || 'unknown',
          importantMetrics: ['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage'],
          reasoning: 'AI 응답 파싱 실패로 기본 지표를 표시합니다.',
          isDefault: true
        }
      });
    }

    return res.status(200).json({
      ok: true,
      data: {
        ticker,
        sector: sector || 'unknown',
        industry: industry || 'unknown',
        importantMetrics: parsed.importantMetrics,
        reasoning: parsed.reasoning || '',
        isDefault: false
      }
    });

  } catch (error) {
    console.error('[Importance API Error]', error);
    return res.status(500).json({ ok: false, error: '서버 오류가 발생했습니다.' });
  }
}
