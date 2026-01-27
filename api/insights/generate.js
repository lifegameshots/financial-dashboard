// api/insights/generate.js
// AI 인사이트 생성 API

import { callGemini, buildValuationPrompt } from './lib/gemini.js';

export default async function handler(req, res) {
  // CORS 헤더 추가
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
      Model: 'gemini-2.0-flash',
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
