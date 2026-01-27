// ============================================
// 개별 지표 AI 해석 API (v2 - 확장)
// ============================================

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_MODEL = 'gemini-2.5-flash';
const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// Gemini API 호출
async function callGemini(prompt) {
  try {
    const response = await fetch(GEMINI_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 4096 }
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      if (response.status === 429) {
        return { ok: false, error: 'API 요청 한도를 초과했습니다. 잠시 후 다시 시도해주세요.' };
      }
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: 'API 인증에 실패했습니다. 관리자에게 문의하세요.' };
      }
      return { ok: false, error: `API 오류: ${errorData.error?.message || response.statusText}` };
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) {
      return { ok: false, error: 'AI 응답을 받지 못했습니다. 다시 시도해주세요.' };
    }

    return { ok: true, text };
  } catch (error) {
    console.error('[Gemini API Error]', error);
    return { ok: false, error: '네트워크 오류가 발생했습니다. 인터넷 연결을 확인해주세요.' };
  }
}

// 값 포맷팅 함수
function formatMetricValue(value, format) {
  if (value === null || value === undefined || isNaN(value)) return 'N/A';
  
  switch (format) {
    case 'percent':
      return `${(value * 100).toFixed(2)}%`;
    case 'times':
      return `${value.toFixed(2)}x`;
    case 'currency':
      return `$${value.toFixed(2)}`;
    case 'years':
      return `${value}년`;
    case 'number':
      if (Math.abs(value) >= 1000000000) {
        return `${(value / 1000000000).toFixed(2)}B`;
      } else if (Math.abs(value) >= 1000000) {
        return `${(value / 1000000).toFixed(2)}M`;
      }
      return value.toFixed(2);
    default:
      return value.toFixed(2);
  }
}

// 시가총액 포맷
function formatMarketCap(marketCap, currency) {
  if (!marketCap) return '미제공';
  
  if (marketCap >= 1000000000000) {
    return `${(marketCap / 1000000000000).toFixed(2)}T ${currency || 'USD'}`;
  } else if (marketCap >= 1000000000) {
    return `${(marketCap / 1000000000).toFixed(2)}B ${currency || 'USD'}`;
  } else if (marketCap >= 1000000) {
    return `${(marketCap / 1000000).toFixed(2)}M ${currency || 'USD'}`;
  }
  return `${marketCap.toFixed(0)} ${currency || 'USD'}`;
}

// 지표별 프롬프트 생성 (v2 - 확장)
function buildMetricPrompt(inputs) {
  const { 
    ticker, metricKey, metricName, value, format, definition, interpretation, signal, 
    sector, industry, businessType, notes, currentPrice, priceChange, priceChangePercent, 
    marketCap, currency, isImportantMetric 
  } = inputs;

  const formattedValue = formatMetricValue(value, format);
  const marketCapText = formatMarketCap(marketCap, currency);

  // 주가 변동 텍스트
  let priceChangeText = '';
  if (currentPrice && priceChange !== undefined && priceChange !== null) {
    const sign = priceChange >= 0 ? '+' : '';
    priceChangeText = `${sign}${priceChange.toFixed(2)} (${sign}${(priceChangePercent || 0).toFixed(2)}%)`;
  }

  return `당신은 가치투자 전문 애널리스트입니다. 아래 기업의 특정 지표를 분석해주세요.

## 기업 정보
- 티커: ${ticker}
- 섹터: ${sector || '미지정'}
- 산업: ${industry || '미지정'}
- 사업유형: ${businessType || '미지정'} (B2B/B2C 등)
- 비고: ${notes || '미제공'}
- 현재 주가: ${currentPrice ? `$${currentPrice.toFixed(2)} ${currency || 'USD'}` : '미제공'} ${priceChangeText ? `(${priceChangeText})` : ''}
- 시가총액: ${marketCapText}

## 분석 대상 지표
- 지표명: ${metricName}
- 현재 값: ${formattedValue}
- 신호 상태: ${signal} (양호/주의/위험/N/A)
${isImportantMetric ? '- ⭐ **이 지표는 해당 섹터/산업에서 특히 중요한 지표입니다**' : ''}

## 지표 정의
${definition}

## 일반적 해석 가이드
${interpretation}

## 분석 요청
위 정보를 바탕으로 **${ticker}**의 **${metricName}** 지표를 분석해주세요.

1. **현재 값 해석** (2-3문장): 현재 값이 의미하는 바를 구체적으로 설명
2. **섹터/산업 맥락** (1-2문장): 해당 섹터/산업에서 이 값이 갖는 의미${isImportantMetric ? ' (이 지표가 특히 중요한 이유 포함)' : ''}
3. **체크포인트** (1-2문장): 투자자가 추가로 확인해야 할 사항

## 제약사항
- 절대 매수/매도/관망 등의 투자 의견을 제시하지 마세요
- 한국어로 100-150단어 이내로 작성
- 마크다운 형식(##, **) 사용`;
}

// API 핸들러
export default async function handler(req, res) {
  // CORS 헤더
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  // API 키 확인
  if (!GEMINI_API_KEY) {
    console.error('[Metric API] GEMINI_API_KEY not configured');
    return res.status(500).json({ ok: false, error: 'AI 서비스가 설정되지 않았습니다.' });
  }

  try {
    const { 
      ticker, metricKey, metricName, value, format, definition, interpretation, signal, 
      sector, industry, businessType, notes, currentPrice, priceChange, priceChangePercent, 
      marketCap, currency, isImportantMetric 
    } = req.body;

    // 필수 입력 검증
    if (!ticker || !metricKey || !metricName || value === undefined || value === null) {
      return res.status(400).json({ ok: false, error: '필수 입력값이 누락되었습니다.' });
    }

    // 프롬프트 생성
    const prompt = buildMetricPrompt({
      ticker,
      metricKey,
      metricName,
      value,
      format: format || 'number',
      definition: definition || '정의 없음',
      interpretation: interpretation || '해석 가이드 없음',
      signal: signal || 'N/A',
      sector,
      industry,
      businessType,
      notes,
      currentPrice,
      priceChange,
      priceChangePercent,
      marketCap,
      currency,
      isImportantMetric: isImportantMetric || false
    });

    // Gemini 호출
    const result = await callGemini(prompt);

    if (!result.ok) {
      return res.status(500).json({ ok: false, error: result.error });
    }

    // 응답 반환
    return res.status(200).json({
      ok: true,
      data: {
        ticker,
        metricKey,
        metricName,
        value,
        interpretation: result.text,
        generatedAt: new Date().toISOString()
      }
    });

  } catch (error) {
    console.error('[Metric API Error]', error);
    return res.status(500).json({ ok: false, error: '서버 오류가 발생했습니다.' });
  }
}
