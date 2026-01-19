import React, { useState, useCallback } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area } from 'recharts';
import * as XLSX from 'xlsx';

// 업종별 유의사항 데이터
const INDUSTRY_NOTES = {
  software: {
    name: 'IT/소프트웨어 (Software)',
    notes: [
      'PER이 높아도 성장률과 마진 지속성이 핵심 — 성장 둔화 시 멀티플 급락 위험',
      'FCF 전환율(FCF/Net Income)이 높으면 이익의 질이 우수',
      '구독 모델은 반복매출(ARR) 성장률과 고객이탈률(Churn)도 중요',
      '💡 Buffett 관점: 현금창출력이 안정적인 SW 기업은 "채권형 수익" 해석 가능'
    ]
  },
  semiconductors: {
    name: '반도체 (Semiconductors)',
    notes: [
      '경기 사이클이 크므로 TTM 지표가 피크/바닥에서 왜곡될 수 있음',
      'PER이 낮을 때가 오히려 사이클 피크(이익 정점)일 수 있음 — 주의',
      'Capex 집약적이라 FCF가 일시적으로 마이너스일 수 있음',
      '재고회전율과 가동률 추이도 함께 확인 권장'
    ]
  },
  consumerStaples: {
    name: '필수소비재 (Consumer Staples)',
    notes: [
      '배당과 현금흐름 안정성이 강점 — 과도한 성장 기대 PER은 위험',
      '브랜드 파워와 가격결정력(Pricing Power)이 핵심 경쟁력',
      '💡 Buffett 관점: 안정적 현금흐름을 "채권 쿠폰"처럼 해석하기 좋은 업종',
      'Dividend Yield + FCF Yield 조합으로 밸류에이션 판단 유용'
    ]
  },
  industrials: {
    name: '산업재 (Industrials)',
    notes: [
      '경기 민감도가 높아 TTM 이익이 경기 국면에 따라 크게 변동',
      '수주잔고(Backlog)와 가동률이 선행지표 역할',
      'Capex 사이클에 따라 FCF 변동이 클 수 있음',
      'EV/EBITDA가 PER보다 비교에 유용한 경우 많음'
    ]
  },
  energy: {
    name: '에너지 (Energy)',
    notes: [
      '유가/원자재 가격에 의해 이익 변동이 극심 — PER만 보면 착시 발생',
      '저PER이 저평가가 아닐 수 있음(유가 피크 시점)',
      'EV/EBITDA, FCF Yield가 더 유용한 지표',
      '배당 지속성은 유가 하락 시에도 유지되는지 확인 필요'
    ]
  },
  financials: {
    name: '금융/은행 (Financials/Banks)',
    notes: [
      'PER보다 PBR과 ROE 중심으로 판단 — 자기자본 대비 수익성이 핵심',
      '부채비율 지표 해석 주의: 금융업은 레버리지가 비즈니스 모델',
      '순이자마진(NIM)과 대손충당금 추이가 중요',
      'Book Value 성장률과 ROE 지속성 확인'
    ]
  },
  insurance: {
    name: '보험 (Insurance)',
    notes: [
      '투자손익과 금리에 민감 — ROE 변동 원인(영업/투자)을 구분해야 함',
      'Combined Ratio(손해율+사업비율)가 100% 미만이면 언더라이팅 이익',
      '자본 변동(평가손익)이 ROE에 영향 — 실질 수익성과 구분 필요',
      '💡 금리 상승기에는 채권 평가손실로 자본 감소 가능'
    ]
  },
  utilities: {
    name: '유틸리티 (Utilities)',
    notes: [
      '고부채 구조가 일반적 — 금리에 민감(이자비용 증가)',
      '배당 지속성과 부채 상환 능력 중심으로 판단',
      '💡 Buffett 관점: 안정적 현금흐름을 "채권"처럼 해석하기 좋은 업종',
      '규제 환경과 요금 인상 가능성도 체크'
    ]
  },
  telecom: {
    name: '통신 (Telecom)',
    notes: [
      '고정비 비중이 높아 매출 변동 시 이익 레버리지 큼',
      'Capex 집약적(5G 투자 등) — FCF가 일시적으로 낮을 수 있음',
      '가입자당 매출(ARPU)과 해지율(Churn)이 핵심 지표',
      '배당 지속성 확인 필요'
    ]
  },
  reits: {
    name: '리츠/부동산 (REITs)',
    notes: [
      'EPS 대신 FFO/AFFO가 핵심 지표 — 감가상각 제외한 현금흐름',
      'PER보다 P/FFO, P/AFFO로 밸류에이션 판단',
      '배당 지속성과 Payout Ratio(배당/FFO) 확인 필수',
      '💡 Buffett 관점: 임대수익을 "채권 쿠폰"처럼 해석 가능한 대표 업종'
    ]
  }
};

// 지표 정의 및 해석 데이터
const METRIC_INFO = {
  // 성장성
  revenueGrowth: {
    name: '매출 성장률(Revenue Growth YoY)',
    definition: '전년 대비 매출 증가율 (TTM 기준)',
    interpretation: '지속적으로 플러스이면 기업 외형이 성장 중. 급격한 변동은 경기/일회성 요인 점검 필요.',
    format: 'percent'
  },
  epsGrowth: {
    name: 'EPS 성장률(EPS Growth YoY)',
    definition: '전년 대비 주당순이익 증가율 (TTM 기준)',
    interpretation: '장기적으로 꾸준히 증가하면 이익 성장과 주주가치 개선 가능성. 감소가 반복되면 이익 구조 점검.',
    format: 'percent'
  },
  ebitGrowth: {
    name: 'EBIT 성장률(EBIT Growth YoY)',
    definition: '전년 대비 영업이익 증가율 (TTM 기준)',
    interpretation: '매출보다 빠르게 증가하면 레버리지 효과(마진 개선) 가능. 감소하면 비용 구조/경쟁 심화 체크.',
    format: 'percent'
  },
  ebitdaGrowth: {
    name: 'EBITDA 성장률(EBITDA Growth YoY)',
    definition: '전년 대비 EBITDA 증가율 (TTM 기준)',
    interpretation: '현금창출력(감가상각 이전) 성장 확인. 큰 변동은 비용/일회성/회계 분류 변화 점검.',
    format: 'percent'
  },
  // 수익성
  operatingMargin: {
    name: '영업이익률(Operating Margin)',
    definition: '영업이익률(본업 마진) = EBIT / Revenue (TTM)',
    interpretation: '높을수록 본업 수익성이 우수. 장기 하락은 가격경쟁/비용상승/수요 둔화 가능성.',
    format: 'percent'
  },
  netProfitMargin: {
    name: '순이익률(Net Profit Margin)',
    definition: '순이익률 = Net Income / Revenue (TTM)',
    interpretation: '영업 외 손익/세금/금융비용까지 반영. 영업이익률 대비 급격한 괴리는 비영업 요인 점검.',
    format: 'percent'
  },
  ebitdaMargin: {
    name: 'EBITDA 마진(EBITDA Margin)',
    definition: 'EBITDA 마진 = EBITDA / Revenue (TTM)',
    interpretation: '감가상각 영향을 제거한 수익성. 자본집약 업종 비교에 유용.',
    format: 'percent'
  },
  roe: {
    name: '자기자본이익률(ROE)',
    definition: '자기자본이익률 = Net Income (TTM) / Common Equity',
    interpretation: '높고 안정적이면 자본 효율 우수. 레버리지로 ROE가 높아질 수 있어 부채비율과 함께 확인.',
    format: 'percent'
  },
  roa: {
    name: '총자산이익률(ROA)',
    definition: '총자산이익률 = Net Income (TTM) / Total Assets',
    interpretation: '자산 대비 이익창출력. 자산이 큰 업종은 상대적으로 낮을 수 있으니 업종 비교가 중요.',
    format: 'percent'
  },
  roic: {
    name: '투하자본이익률(ROIC)',
    definition: '투하자본이익률 = NOPAT (TTM) / Invested Capital',
    interpretation: 'ROIC > WACC이면 가치 창출 가능성이 높음. 장기적으로 유지/상승하면 경쟁우위 가능성.',
    format: 'percent'
  },
  // 효율성
  totalAssetTurnover: {
    name: '총자산회전율(Total Asset Turnover)',
    definition: '총자산회전율 = Revenue (TTM) / Total Assets',
    interpretation: '높을수록 자산 활용 효율이 좋음. 하락 추세면 자산이 늘었는데 매출이 따라오지 못할 수 있음.',
    format: 'times'
  },
  ppeTurnover: {
    name: '유형자산회전율(PP&E Turnover)',
    definition: '유형자산회전율 = Revenue (TTM) / PP&E Net',
    interpretation: '높을수록 설비 효율 우수. 투자(증설) 직후에는 일시적으로 낮아질 수 있음.',
    format: 'times'
  },
  receivablesTurnover: {
    name: '매출채권회전율(Receivables Turnover)',
    definition: '매출채권회전율 = Revenue (TTM) / Accounts Receivable',
    interpretation: '낮아지면 회수 지연/신용리스크 가능성. 급락 시 대손/경기 둔화 점검.',
    format: 'times'
  },
  // 안정성
  debtToEquity: {
    name: '부채비율(Debt to Equity)',
    definition: '부채비율 = Total Liabilities / Total Equity',
    interpretation: '높을수록 재무레버리지 위험 증가. 업종 특성 고려 필요(금융/유틸리티 등).',
    format: 'times'
  },
  interestCoverage: {
    name: '이자보상배율(Interest Coverage)',
    definition: '이자보상배율 = EBIT (TTM) / Net Interest Expenses (TTM)',
    interpretation: '1 미만이면 이자 상환 부담이 큼. 3~5 이상이면 상대적으로 안정적.',
    format: 'times'
  },
  leverageRatio: {
    name: '레버리지 비율(Leverage Ratio)',
    definition: '레버리지 비율 = Total Debt / Total Assets',
    interpretation: '높을수록 부채 의존도가 높음. 금리 상승기에 취약할 수 있음.',
    format: 'percent'
  },
  // 현금흐름
  operatingCashFlow: {
    name: '영업현금흐름(Operating Cash Flow TTM)',
    definition: '영업현금흐름 (CFO) - 최근 4분기 합산',
    interpretation: '플러스이며 증가하면 현금창출력이 안정적. 순이익과 괴리 크면 이익 질 점검.',
    format: 'number'
  },
  freeCashFlow: {
    name: '잉여현금흐름(Free Cash Flow TTM)',
    definition: '잉여현금흐름 = CFO - Capex (최근 4분기 합산)',
    interpretation: '장기적으로 플러스면 배당/자사주/부채상환 여력. 마이너스 반복이면 성장투자/현금 압박 확인.',
    format: 'number'
  },
  leveredFCF: {
    name: '레버드 FCF(Levered FCF TTM)',
    definition: '이자 지급 후 잉여현금 (최근 4분기 합산)',
    interpretation: '부채가 있는 기업에서 실질 여유현금 파악. 지속적 플러스가 안정성에 유리.',
    format: 'number'
  },
  fcfMargin: {
    name: 'FCF 마진(FCF Margin)',
    definition: 'FCF 마진 = FCF (TTM) / Revenue (TTM)',
    interpretation: '높고 안정적이면 강한 현금창출 구조. 마진 하락 시 Capex 증가/운전자본 악화 가능.',
    format: 'percent'
  },
  // 주당/밸류에이션
  eps: {
    name: '주당순이익(EPS TTM)',
    definition: '주당순이익 = Net Income (TTM) / Shares',
    interpretation: '장기 성장 여부가 중요. 일회성 이익/손실 발생 시 보정 필요.',
    format: 'currency'
  },
  bps: {
    name: '주당순자산(BPS)',
    definition: '주당순자산 = Common Equity / Shares',
    interpretation: '장부가치 기준의 기업 자본 규모. 자산주/금융업 비교에 유용.',
    format: 'currency'
  },
  per: {
    name: '주가수익비율(PER)',
    definition: '주가수익비율 = Price / EPS (TTM)',
    interpretation: '⚠️ 금리 상승 구간에서는 낮은 PER도 비쌀 수 있음. 적자/이익 급감 시 왜곡(NM/음수) 가능. 💡 Buffett 관점: E/P(이익수익률)을 국채수익률과 비교하는 "Equity Bond" 프레임워크 활용 가능.',
    format: 'times'
  },
  pbr: {
    name: '주가순자산비율(PBR)',
    definition: '주가순자산비율 = Price / BPS',
    interpretation: '1 미만이면 저평가 가능성 있으나, 자산의 질/수익성(ROE) 확인 필수.',
    format: 'times'
  },
  marketCap: {
    name: '시가총액(Market Cap)',
    definition: '시가총액 = Price × Shares',
    interpretation: '시장이 평가한 기업의 주주가치 규모.',
    format: 'number'
  },
  ev: {
    name: '기업가치(Enterprise Value)',
    definition: '기업가치 = Market Cap + Total Debt - Cash',
    interpretation: '인수 관점에서 회사 전체 가격.',
    format: 'number'
  },
  evEbit: {
    name: 'EV/EBIT',
    definition: '기업가치 대비 영업이익 배수 (TTM)',
    interpretation: '업종 비교에 유용. 낮으면 저평가 가능성, 높으면 성장 기대 반영 가능.',
    format: 'times'
  },
  evEbitda: {
    name: 'EV/EBITDA',
    definition: '기업가치 대비 EBITDA 배수 (TTM)',
    interpretation: '업종 비교에 유용. 낮으면 저평가 가능성, 높으면 성장 기대 반영 가능.',
    format: 'times'
  },
  // 신규 밸류에이션 지표
  earningsYield: {
    name: '이익수익률(Earnings Yield)',
    definition: '이익수익률 = EPS (TTM) / Price = 1 / PER',
    interpretation: '💡 Buffett "Equity Bond" 관점: E/P가 국채수익률보다 충분히 높으면 상대적으로 매력적. 금리가 올라가면 같은 E/P도 상대 매력이 떨어짐. ⚠️ 적자/이익 급감 시 왜곡될 수 있음.',
    format: 'percent'
  },
  dividendYield: {
    name: '배당수익률(Dividend Yield)',
    definition: '배당수익률 = Annual DPS / Price',
    interpretation: '💡 현금으로 회수하는 수익률이며 금리와 비교가 직관적. E/P는 이익 기준, Dividend Yield는 현금 환원 기준이라 둘이 다를 수 있음. ⚠️ "감당 가능한 배당"인지(Payout/FCF Payout) 함께 확인 필요.',
    format: 'percent'
  },
  fcfYield: {
    name: '자유현금흐름 수익률(FCF Yield)',
    definition: 'FCF Yield = FCF (TTM) / Market Cap',
    interpretation: '💡 Buffett 관점: 회계이익(EPS) 대신 "현금"으로 회사가 싼지/비싼지 판단. 현금창출력을 채권 쿠폰처럼 보는 해석 가능. ⚠️ FCF가 일시적으로 튀면 왜곡 가능(운전자본/Capex 영향).',
    format: 'percent'
  },
  evFcf: {
    name: '기업가치/자유현금흐름(EV/FCF)',
    definition: 'EV/FCF = Enterprise Value / FCF (TTM)',
    interpretation: '시총이 아니라 "인수 관점의 기업가치(EV)" 대비 현금창출 배수. 낮을수록 현금창출 대비 저평가 가능성. ⚠️ FCF 변동성이 크면 해석 주의.',
    format: 'times'
  },
  dividendPayout: {
    name: '배당성향(Dividend Payout)',
    definition: '배당성향 = Annual Dividend / EPS (TTM)',
    interpretation: '배당이 이익 대비 과도하면 지속가능성 리스크. 일반적으로 50% 이하가 안정적이나 업종별 차이 있음. ⚠️ 100% 이상이면 이익 이상을 배당하는 것이므로 주의.',
    format: 'percent'
  },
  shareholderYield: {
    name: '주주수익률(Shareholder Yield)',
    definition: '주주수익률 ≈ Dividend Yield + Buyback Yield (주식수 감소율)',
    interpretation: '배당+자사주매입 포함한 총 주주환원 수준. Dividend Yield만 볼 때보다 실질 환원을 더 정확히 파악. 💡 Buffett 관점: 총 현금환원을 "채권 쿠폰"처럼 해석 가능.',
    format: 'percent'
  },
  peg: {
    name: 'PEG 비율(PEG Ratio)',
    definition: 'PEG = PER / EPS Growth (YoY, %)',
    interpretation: '성장률 대비 PER이 과한지/정당한지 간단히 보는 필터. 일반적으로 1 이하면 성장 대비 저평가 가능성. ⚠️ 성장률이 음수/0이면 계산 불가. (EPS Growth는 %로 변환해 계산: PER / 성장률%)',
    format: 'times'
  },
  // 듀퐁
  profitMarginDupont: {
    name: '순이익률-듀퐁(Profit Margin DuPont)',
    definition: '순이익률 = Net Income / Revenue (TTM)',
    interpretation: 'ROE 분해 요소: 마진이 개선되면 수익성 기여도 상승.',
    format: 'percent'
  },
  assetTurnoverDupont: {
    name: '자산회전율-듀퐁(Asset Turnover DuPont)',
    definition: '자산회전율 = Revenue (TTM) / Total Assets',
    interpretation: 'ROE 분해 요소: 회전율 개선은 자산 효율 기여도 상승.',
    format: 'times'
  },
  equityMultiplier: {
    name: '레버리지-듀퐁(Equity Multiplier)',
    definition: '레버리지 = Total Assets / Common Equity',
    interpretation: 'ROE 분해 요소: 레버리지 증가는 위험과 함께 ROE 상승 가능.',
    format: 'times'
  },
  taxBurden: {
    name: '세금부담(Tax Burden)',
    definition: '세금 부담 비율 = Net Income / EBT (TTM)',
    interpretation: '하락하면 세금 비용/과세 환경 변화 영향 가능.',
    format: 'percent'
  },
  interestBurden: {
    name: '이자부담(Interest Burden)',
    definition: '이자 부담 비율 = EBT / EBIT (TTM)',
    interpretation: '하락하면 금융비용 부담 증가. 부채/금리 상승 영향 가능.',
    format: 'percent'
  },
  // 고급 지표
  croic: {
    name: '현금흐름 투하자본수익률(CROIC)',
    definition: '현금흐름 기반 투하자본 수익률 = FCF (TTM) / Invested Capital',
    interpretation: '회계이익보다 "진짜 현금창출" 관점. 높고 안정적이면 매우 우수.',
    format: 'percent'
  },
  capexRatio: {
    name: '매출대비 설비투자(Capex Ratio)',
    definition: '매출 대비 설비투자 비율 = Capex (TTM) / Revenue (TTM)',
    interpretation: '높으면 자본집약적 구조 가능. 유지보수/성장투자 구분이 중요.',
    format: 'percent'
  },
  qualityOfEarnings: {
    name: '이익의 질(Quality of Earnings)',
    definition: '이익의 질 = CFO (TTM) / Net Income (TTM)',
    interpretation: '1 이상이면 현금흐름이 이익을 잘 지지. 1 미만이면 매출채권/재고/회계 추정치 점검 필요.',
    format: 'times'
  },
  debtToEbitda: {
    name: '부채/EBITDA(Debt/EBITDA)',
    definition: '부채 상환 부담 지표 = Total Debt / EBITDA (TTM)',
    interpretation: '3 이상이면 부담이 커질 수 있음(업종별 상이). 상승 추세면 위험 증가.',
    format: 'times'
  },
  intangiblesRatio: {
    name: '무형자산비중(Intangibles Ratio)',
    definition: '무형자산 비중 = (Goodwill + Other Intangibles) / Total Assets',
    interpretation: '지나치게 높으면 자산의 질/손상차손 리스크 증가. M&A 잦은 기업에서 주의.',
    format: 'percent'
  },
  cashRatio: {
    name: '현금비중(Cash Ratio)',
    definition: '현금 비중 = Cash / Total Assets',
    interpretation: '높으면 방어력/유연성. 너무 높으면 성장투자 기회 부족/자본 비효율 가능.',
    format: 'percent'
  },
  roicWaccSpread: {
    name: 'ROIC-WACC 스프레드(ROIC-WACC Spread)',
    definition: '자본비용 대비 초과수익 = ROIC - WACC',
    interpretation: '양수+확대=가치창출. 음수=가치파괴 가능. 장기 경쟁력 판단의 핵심.',
    format: 'percent'
  },
  // TTM 원본 데이터
  revenueTTM: {
    name: '매출(Revenue TTM)',
    definition: '최근 4분기 매출 합계',
    interpretation: '기업의 연간 매출 규모를 분기별로 업데이트하여 확인.',
    format: 'number'
  },
  ebitTTM: {
    name: '영업이익(EBIT TTM)',
    definition: '최근 4분기 영업이익 합계',
    interpretation: '본업의 수익성을 분기별로 업데이트하여 확인.',
    format: 'number'
  },
  netIncomeTTM: {
    name: '순이익(Net Income TTM)',
    definition: '최근 4분기 순이익 합계',
    interpretation: '최종 이익 규모를 분기별로 업데이트하여 확인.',
    format: 'number'
  }
};

// 배너 카드 콘텐츠 정의
const BANNER_CONTENTS = {
  cycle: {
    title: '✅ 사이클 위치(Cycle Position)',
    content: [
      '✅ 분석할 기업의 현재 사이클 위치(확장(활황) → 정점 → 수축(불황) → 저점 → 다시 확장)를 꼭 확인하세요.',
      '사이클 정점에서는 PER이 싸 보일 수 있고, 저점에서는 PER이 비싸 보일 수 있습니다.',
      'FCF, 마진, 성장률(TTM)도 사이클 영향으로 왜곡될 수 있습니다.'
    ]
  },
  discount: {
    title: '✅ 할인 원칙(Discount)',
    content: [
      '✅ 미래라는 변수에는 반드시 할인이 들어가야 한다. 높은 불확실성에는 높은 할인, 낮은 불확실성에는 낮은 할인',
      '할인율이 올라가면 내재가치는 내려갑니다.',
      '불확실성이 큰 기업일수록 더 보수적인 할인율이 필요합니다.'
    ]
  },
  evidence: {
    title: '⚠️ 판단근거(Verify Evidence)',
    content: [
      '⚠️ 최종 판단 전에 반드시 \'수치의 근거\'를 확인하세요.',
      'TTM 지표는 일시적 요인(사이클/일회성/운전자본/Capex)에 의해 왜곡될 수 있습니다.',
      'PER/FCF/배당/내재가치는 \'가정\'과 \'지속가능성\'이 핵심입니다.'
    ],
    checklist: [
      '이익이 일회성인가? (일회성 손익/환율/자산매각)',
      'FCF가 정상화된 값인가? (운전자본 급변/Capex 급변)',
      '마진이 구조적으로 유지 가능한가? (경쟁/가격/수요)',
      '주주환원이 지속 가능한가? (배당성향/현금흐름/부채)',
      '금리/할인율 변화에 민감한 업종인가?'
    ]
  }
};

// 숫자 포맷팅 함수
const formatValue = (value, format) => {
  if (value === null || value === undefined || isNaN(value)) return 'N/A';
  if (!isFinite(value)) return 'N/A';
  
  switch (format) {
    case 'percent':
      return `${(value * 100).toFixed(1)}%`;
    case 'times':
      return `${value.toFixed(2)}x`;
    case 'currency':
      return `$${value.toFixed(2)}`;
    case 'number':
      if (Math.abs(value) >= 1000) {
        return `${(value / 1000).toFixed(1)}B`;
      }
      return value.toFixed(1);
    default:
      return value.toFixed(2);
  }
};

// 차트 라벨 포맷팅
const formatChartLabel = (value, format) => {
  if (value === null || value === undefined || isNaN(value)) return '';
  if (!isFinite(value)) return '';
  switch (format) {
    case 'percent':
      return `${(value * 100).toFixed(1)}%`;
    case 'times':
      return `${value.toFixed(1)}x`;
    case 'currency':
      return `$${value.toFixed(2)}`;
    case 'number':
      if (Math.abs(value) >= 1000) return `${(value / 1000).toFixed(0)}B`;
      return value.toFixed(0);
    default:
      return value.toFixed(1);
  }
};

// 모달 컴포넌트
const Modal = ({ isOpen, onClose, title, children }) => {
  if (!isOpen) return null;
  
  return (
    <div 
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px'
      }}
      onClick={onClose}
    >
      <div 
        style={{
          background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
          borderRadius: '16px',
          padding: '24px',
          maxWidth: '600px',
          width: '100%',
          maxHeight: '80vh',
          overflowY: 'auto',
          border: '1px solid rgba(255,255,255,0.2)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', margin: 0 }}>{title}</h3>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(239, 68, 68, 0.2)',
              border: 'none',
              borderRadius: '8px',
              color: '#ef4444',
              fontSize: '18px',
              width: '36px',
              height: '36px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

// 배너 카드 컴포넌트
const BannerCardsRow = () => {
  const [openModal, setOpenModal] = useState(null);

  const cards = [
    { id: 'cycle', color: '#10b981', icon: '🔄' },
    { id: 'discount', color: '#3b82f6', icon: '📉' },
    { id: 'evidence', color: '#f59e0b', icon: '🔍' }
  ];

  return (
    <>
      <div style={{
        display: 'flex',
        gap: '12px',
        padding: '12px 24px',
        background: 'rgba(0,0,0,0.2)',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        flexWrap: 'wrap'
      }}>
        {cards.map(card => (
          <button
            key={card.id}
            onClick={() => setOpenModal(card.id)}
            style={{
              flex: '1 1 200px',
              padding: '12px 16px',
              background: `rgba(${card.color === '#10b981' ? '16,185,129' : card.color === '#3b82f6' ? '59,130,246' : '245,158,11'}, 0.1)`,
              border: `1px solid ${card.color}40`,
              borderRadius: '10px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              transition: 'all 0.2s ease'
            }}
            onMouseOver={(e) => {
              e.currentTarget.style.background = `rgba(${card.color === '#10b981' ? '16,185,129' : card.color === '#3b82f6' ? '59,130,246' : '245,158,11'}, 0.2)`;
              e.currentTarget.style.transform = 'translateY(-2px)';
            }}
            onMouseOut={(e) => {
              e.currentTarget.style.background = `rgba(${card.color === '#10b981' ? '16,185,129' : card.color === '#3b82f6' ? '59,130,246' : '245,158,11'}, 0.1)`;
              e.currentTarget.style.transform = 'translateY(0)';
            }}
          >
            <span style={{ fontSize: '20px' }}>{card.icon}</span>
            <span style={{ color: card.color, fontSize: '13px', fontWeight: '600' }}>
              {BANNER_CONTENTS[card.id].title}
            </span>
          </button>
        ))}
      </div>

      {/* Cycle Modal */}
      <Modal 
        isOpen={openModal === 'cycle'} 
        onClose={() => setOpenModal(null)}
        title={BANNER_CONTENTS.cycle.title}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {BANNER_CONTENTS.cycle.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px',
              background: 'rgba(16, 185, 129, 0.1)',
              borderLeft: '3px solid #10b981',
              borderRadius: '0 8px 8px 0',
              color: '#a0aec0',
              fontSize: '14px',
              lineHeight: '1.6'
            }}>
              {text}
            </div>
          ))}
        </div>
      </Modal>

      {/* Discount Modal */}
      <Modal 
        isOpen={openModal === 'discount'} 
        onClose={() => setOpenModal(null)}
        title={BANNER_CONTENTS.discount.title}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {BANNER_CONTENTS.discount.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px',
              background: 'rgba(59, 130, 246, 0.1)',
              borderLeft: '3px solid #3b82f6',
              borderRadius: '0 8px 8px 0',
              color: '#a0aec0',
              fontSize: '14px',
              lineHeight: '1.6'
            }}>
              {text}
            </div>
          ))}
        </div>
      </Modal>

      {/* Evidence Modal */}
      <Modal 
        isOpen={openModal === 'evidence'} 
        onClose={() => setOpenModal(null)}
        title={BANNER_CONTENTS.evidence.title}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {BANNER_CONTENTS.evidence.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px',
              background: 'rgba(245, 158, 11, 0.1)',
              borderLeft: '3px solid #f59e0b',
              borderRadius: '0 8px 8px 0',
              color: '#a0aec0',
              fontSize: '14px',
              lineHeight: '1.6'
            }}>
              {text}
            </div>
          ))}
          <div style={{ marginTop: '8px' }}>
            <div style={{ color: '#f59e0b', fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>
              📋 체크리스트
            </div>
            {BANNER_CONTENTS.evidence.checklist.map((item, idx) => (
              <div key={idx} style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '8px',
                padding: '8px 12px',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '6px',
                marginBottom: '6px'
              }}>
                <span style={{ color: '#f59e0b' }}>☐</span>
                <span style={{ color: '#a0aec0', fontSize: '13px' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>
    </>
  );
};

// 안전마진 판정 패널 컴포넌트
const SafetyMarginPanel = ({ data, valuationParams }) => {
  const latestData = data.length > 0 ? data[data.length - 1] : null;
  
  if (!latestData || !latestData.price) {
    return (
      <div style={{
        background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
        borderRadius: '16px',
        padding: '20px',
        marginBottom: '20px',
        border: '1px solid rgba(255,255,255,0.1)'
      }}>
        <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
          📊 PER 안전마진 판정 (Equity Bond 관점)
        </h3>
        <div style={{ color: '#888', textAlign: 'center', padding: '20px' }}>
          주가를 입력하면 안전마진 판정이 표시됩니다.
        </div>
      </div>
    );
  }

  const { requiredReturn, earningsYield, fairPerCeiling, yieldSpread, isPerSafeMargin, eps } = latestData;
  const isEpsInvalid = eps === null || eps === undefined || eps <= 0;

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: `2px solid ${isEpsInvalid ? 'rgba(156, 163, 175, 0.5)' : isPerSafeMargin ? 'rgba(16, 185, 129, 0.5)' : 'rgba(239, 68, 68, 0.5)'}`,
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', margin: 0 }}>
          📊 PER 안전마진 판정 (Equity Bond 관점)
        </h3>
        <div style={{
          padding: '8px 16px',
          borderRadius: '20px',
          background: isEpsInvalid ? 'rgba(156, 163, 175, 0.2)' : isPerSafeMargin ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
          color: isEpsInvalid ? '#9ca3af' : isPerSafeMargin ? '#10b981' : '#ef4444',
          fontWeight: '700',
          fontSize: '14px'
        }}>
          {isEpsInvalid ? '⚪ N/A' : isPerSafeMargin ? '✅ Safe Margin' : '⚠️ Expensive'}
        </div>
      </div>

      {isEpsInvalid && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(156, 163, 175, 0.1)',
          borderLeft: '3px solid #9ca3af',
          borderRadius: '0 8px 8px 0',
          marginBottom: '16px'
        }}>
          <div style={{ color: '#9ca3af', fontSize: '13px' }}>
            ⚠️ EPS(TTM)가 0 이하이거나 데이터가 없어 안전마진 판정이 불가합니다.
          </div>
        </div>
      )}

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, 1fr)',
        gap: '16px',
        marginBottom: '20px'
      }}>
        <div style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center'
        }}>
          <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>요구수익률(Required Return)</div>
          <div style={{ color: '#f59e0b', fontSize: '24px', fontWeight: '700', fontFamily: 'monospace' }}>
            {formatValue(requiredReturn, 'percent')}
          </div>
          <div style={{ color: '#666', fontSize: '10px', marginTop: '4px' }}>
            US10Y + Premium + MOS
          </div>
        </div>
        <div style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center'
        }}>
          <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>이익수익률(Earnings Yield)</div>
          <div style={{ 
            color: earningsYield === null ? '#9ca3af' : earningsYield >= requiredReturn ? '#10b981' : '#ef4444', 
            fontSize: '24px', 
            fontWeight: '700', 
            fontFamily: 'monospace' 
          }}>
            {formatValue(earningsYield, 'percent')}
          </div>
          <div style={{ color: '#666', fontSize: '10px', marginTop: '4px' }}>
            E/P = 1/PER
          </div>
        </div>
        <div style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center'
        }}>
          <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>수익률 스프레드(Yield Spread)</div>
          <div style={{ 
            color: yieldSpread === null ? '#9ca3af' : yieldSpread >= 0 ? '#10b981' : '#ef4444', 
            fontSize: '24px', 
            fontWeight: '700', 
            fontFamily: 'monospace' 
          }}>
            {yieldSpread !== null && yieldSpread >= 0 ? '+' : ''}{formatValue(yieldSpread, 'percent')}
          </div>
          <div style={{ color: '#666', fontSize: '10px', marginTop: '4px' }}>
            E/P - Required
          </div>
        </div>
        <div style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '12px',
          padding: '16px',
          textAlign: 'center'
        }}>
          <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>허용 PER 상한(Fair PER Ceiling)</div>
          <div style={{ color: '#3b82f6', fontSize: '24px', fontWeight: '700', fontFamily: 'monospace' }}>
            {formatValue(fairPerCeiling, 'times')}
          </div>
          <div style={{ color: '#666', fontSize: '10px', marginTop: '4px' }}>
            1 / Required Return
          </div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(2, 1fr)',
        gap: '12px'
      }}>
        <div style={{
          padding: '12px 16px',
          background: 'rgba(59, 130, 246, 0.1)',
          borderLeft: '3px solid #3b82f6',
          borderRadius: '0 8px 8px 0'
        }}>
          <div style={{ color: '#60a5fa', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>
            💡 Buffett "Equity Bond" 멘탈 모델
          </div>
          <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>
            주식을 채권처럼 바라보는 관점: E/P(이익수익률)이 국채수익률보다 충분히 높으면 상대적으로 매력적.
            단, "절대 공식"이 아니라 "생각 프레임워크"로 활용하세요.
          </div>
        </div>
        <div style={{
          padding: '12px 16px',
          background: 'rgba(245, 158, 11, 0.1)',
          borderLeft: '3px solid #f59e0b',
          borderRadius: '0 8px 8px 0'
        }}>
          <div style={{ color: '#fbbf24', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>
            ⚠️ 주의사항
          </div>
          <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>
            금리가 올라가면 허용 PER이 내려감. 적자/이익 급감 시 E/P 왜곡 가능.
            Risk Premium은 업종/기업 리스크에 따라 조정 필요.
          </div>
        </div>
      </div>
    </div>
  );
};

// DCF 내재가치 패널 컴포넌트
const IntrinsicValuePanel = ({ data, dcfParams, setDcfParams, valuationParams }) => {
  const latestData = data.length > 0 ? data[data.length - 1] : null;
  
  const calculateDCF = (fcf, growthRate, discountRate, terminalGrowth, years) => {
    if (!fcf || fcf <= 0 || discountRate <= 0 || terminalGrowth >= discountRate) {
      return null;
    }
    
    let pvCashFlows = 0;
    let currentFCF = fcf;
    
    // Year 1 to N cash flows
    for (let i = 1; i <= years; i++) {
      currentFCF = currentFCF * (1 + growthRate);
      pvCashFlows += currentFCF / Math.pow(1 + discountRate, i);
    }
    
    // Terminal Value (Gordon Growth Model)
    const terminalFCF = currentFCF * (1 + terminalGrowth);
    const terminalValue = terminalFCF / (discountRate - terminalGrowth);
    const pvTerminalValue = terminalValue / Math.pow(1 + discountRate, years);
    
    return pvCashFlows + pvTerminalValue;
  };

  const fcfTTM = latestData?.fcfTTM || latestData?.freeCashFlow || null;
  const shares = latestData?.shares || (latestData?.marketCap && latestData?.price ? latestData.marketCap / latestData.price : null);
  const price = latestData?.price || null;
  const discountRate = valuationParams.us10y + valuationParams.riskPremium + valuationParams.mosBuffer;

  const scenarios = {
    low: calculateDCF(fcfTTM, dcfParams.gLow, discountRate, dcfParams.gTerminal, dcfParams.years),
    base: calculateDCF(fcfTTM, dcfParams.gBase, discountRate, dcfParams.gTerminal, dcfParams.years),
    high: calculateDCF(fcfTTM, dcfParams.gHigh, discountRate, dcfParams.gTerminal, dcfParams.years)
  };

  const perShareValues = {
    low: scenarios.low && shares ? scenarios.low / shares : null,
    base: scenarios.base && shares ? scenarios.base / shares : null,
    high: scenarios.high && shares ? scenarios.high / shares : null
  };

  const mosPercent = {
    low: perShareValues.low && price ? ((perShareValues.low - price) / price) : null,
    base: perShareValues.base && price ? ((perShareValues.base - price) / price) : null,
    high: perShareValues.high && price ? ((perShareValues.high - price) / price) : null
  };

  const isUndervalued = mosPercent.base !== null && mosPercent.base > 0;
  const terminalGrowthWarning = dcfParams.gTerminal >= discountRate;

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: '1px solid rgba(139, 92, 246, 0.3)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', margin: 0 }}>
          💎 버핏식 내재가치 (DCF 3-Scenario)
        </h3>
        {price && mosPercent.base !== null && !terminalGrowthWarning && (
          <div style={{
            padding: '8px 16px',
            borderRadius: '20px',
            background: isUndervalued ? 'rgba(16, 185, 129, 0.2)' : 'rgba(239, 68, 68, 0.2)',
            color: isUndervalued ? '#10b981' : '#ef4444',
            fontWeight: '700',
            fontSize: '14px'
          }}>
            {isUndervalued ? '✅ Undervalued' : '⚠️ Overvalued'}
          </div>
        )}
      </div>

      {/* 입력 파라미터 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(5, 1fr)',
        gap: '12px',
        marginBottom: '20px',
        padding: '16px',
        background: 'rgba(0,0,0,0.2)',
        borderRadius: '12px'
      }}>
        <div>
          <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
            Low Growth (g_low)
          </label>
          <input
            type="number"
            step="0.01"
            value={dcfParams.gLow}
            onChange={(e) => setDcfParams({...dcfParams, gLow: parseFloat(e.target.value) || 0})}
            style={{
              width: '100%',
              padding: '8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              color: '#e0e0e0',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <div>
          <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
            Base Growth (g_base)
          </label>
          <input
            type="number"
            step="0.01"
            value={dcfParams.gBase}
            onChange={(e) => setDcfParams({...dcfParams, gBase: parseFloat(e.target.value) || 0})}
            style={{
              width: '100%',
              padding: '8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              color: '#e0e0e0',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <div>
          <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
            High Growth (g_high)
          </label>
          <input
            type="number"
            step="0.01"
            value={dcfParams.gHigh}
            onChange={(e) => setDcfParams({...dcfParams, gHigh: parseFloat(e.target.value) || 0})}
            style={{
              width: '100%',
              padding: '8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              color: '#e0e0e0',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <div>
          <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
            예측기간 (N years)
          </label>
          <input
            type="number"
            step="1"
            value={dcfParams.years}
            onChange={(e) => setDcfParams({...dcfParams, years: parseInt(e.target.value) || 10})}
            style={{
              width: '100%',
              padding: '8px',
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '6px',
              color: '#e0e0e0',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>
        <div>
          <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
            Terminal Growth (g_t)
          </label>
          <input
            type="number"
            step="0.005"
            value={dcfParams.gTerminal}
            onChange={(e) => setDcfParams({...dcfParams, gTerminal: parseFloat(e.target.value) || 0})}
            style={{
              width: '100%',
              padding: '8px',
              background: terminalGrowthWarning ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255,255,255,0.05)',
              border: `1px solid ${terminalGrowthWarning ? '#ef4444' : 'rgba(255,255,255,0.1)'}`,
              borderRadius: '6px',
              color: '#e0e0e0',
              fontSize: '12px',
              boxSizing: 'border-box'
            }}
          />
        </div>
      </div>

      {/* 할인율 표시 */}
      <div style={{
        display: 'flex',
        gap: '16px',
        marginBottom: '20px',
        padding: '12px 16px',
        background: 'rgba(59, 130, 246, 0.1)',
        borderRadius: '8px'
      }}>
        <div>
          <span style={{ color: '#888', fontSize: '11px' }}>할인율 (r): </span>
          <span style={{ color: '#60a5fa', fontSize: '13px', fontWeight: '600' }}>
            {(discountRate * 100).toFixed(1)}%
          </span>
          <span style={{ color: '#666', fontSize: '10px', marginLeft: '4px' }}>(= Required Return)</span>
        </div>
        <div>
          <span style={{ color: '#888', fontSize: '11px' }}>FCF(TTM): </span>
          <span style={{ color: '#10b981', fontSize: '13px', fontWeight: '600' }}>
            {fcfTTM ? `$${(fcfTTM / 1000).toFixed(1)}B` : 'N/A'}
          </span>
        </div>
        <div>
          <span style={{ color: '#888', fontSize: '11px' }}>현재 주가: </span>
          <span style={{ color: '#f59e0b', fontSize: '13px', fontWeight: '600' }}>
            {price ? `$${price.toFixed(2)}` : 'N/A'}
          </span>
        </div>
      </div>

      {/* 경고 메시지 */}
      {terminalGrowthWarning && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(239, 68, 68, 0.1)',
          borderLeft: '3px solid #ef4444',
          borderRadius: '0 8px 8px 0',
          marginBottom: '16px'
        }}>
          <div style={{ color: '#ef4444', fontSize: '13px', fontWeight: '600' }}>
            ⚠️ 수학적으로 계산 불가: Terminal Growth(g_t) ≥ 할인율(r)
          </div>
          <div style={{ color: '#a0aec0', fontSize: '12px', marginTop: '4px' }}>
            터미널 성장률은 반드시 할인율보다 낮아야 합니다. 현재 할인율: {(discountRate * 100).toFixed(1)}%
          </div>
        </div>
      )}

      {fcfTTM <= 0 && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(156, 163, 175, 0.1)',
          borderLeft: '3px solid #9ca3af',
          borderRadius: '0 8px 8px 0',
          marginBottom: '16px'
        }}>
          <div style={{ color: '#9ca3af', fontSize: '13px' }}>
            ⚠️ FCF(TTM)가 0 이하이므로 DCF 계산이 불가합니다.
          </div>
        </div>
      )}

      {/* 결과 테이블 */}
      {!terminalGrowthWarning && fcfTTM > 0 && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '16px',
          marginBottom: '20px'
        }}>
          {[
            { key: 'low', label: 'Bear (Low)', color: '#ef4444', growth: dcfParams.gLow },
            { key: 'base', label: 'Base', color: '#f59e0b', growth: dcfParams.gBase },
            { key: 'high', label: 'Bull (High)', color: '#10b981', growth: dcfParams.gHigh }
          ].map(scenario => (
            <div key={scenario.key} style={{
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '12px',
              padding: '16px',
              borderTop: `3px solid ${scenario.color}`
            }}>
              <div style={{ color: scenario.color, fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>
                {scenario.label} (g={((scenario.growth) * 100).toFixed(0)}%)
              </div>
              <div style={{ marginBottom: '8px' }}>
                <div style={{ color: '#888', fontSize: '11px' }}>내재가치 (EV)</div>
                <div style={{ color: '#e0e0e0', fontSize: '16px', fontWeight: '600', fontFamily: 'monospace' }}>
                  {scenarios[scenario.key] ? `$${(scenarios[scenario.key] / 1000).toFixed(1)}B` : 'N/A'}
                </div>
              </div>
              <div style={{ marginBottom: '8px' }}>
                <div style={{ color: '#888', fontSize: '11px' }}>주당 내재가치</div>
                <div style={{ color: '#e0e0e0', fontSize: '16px', fontWeight: '600', fontFamily: 'monospace' }}>
                  {perShareValues[scenario.key] ? `$${perShareValues[scenario.key].toFixed(2)}` : 'N/A'}
                </div>
              </div>
              <div>
                <div style={{ color: '#888', fontSize: '11px' }}>MOS %</div>
                <div style={{ 
                  color: mosPercent[scenario.key] !== null ? (mosPercent[scenario.key] >= 0 ? '#10b981' : '#ef4444') : '#9ca3af',
                  fontSize: '18px', 
                  fontWeight: '700', 
                  fontFamily: 'monospace' 
                }}>
                  {mosPercent[scenario.key] !== null 
                    ? `${mosPercent[scenario.key] >= 0 ? '+' : ''}${(mosPercent[scenario.key] * 100).toFixed(1)}%`
                    : 'N/A'}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Buffett 인용 */}
      <div style={{
        padding: '16px',
        background: 'rgba(139, 92, 246, 0.1)',
        borderLeft: '3px solid #8b5cf6',
        borderRadius: '0 8px 8px 0'
      }}>
        <div style={{ color: '#a78bfa', fontSize: '12px', fontStyle: 'italic', marginBottom: '8px' }}>
          "We define intrinsic value as the discounted value of the cash that can be taken out of a business during its remaining life."
          <span style={{ color: '#888', marginLeft: '8px' }}>— Warren Buffett</span>
        </div>
        <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>
          내재가치는 기업이 평생 동안 '꺼낼 수 있는 현금'을 할인한 현재가치(DCF 관점)입니다.
          할인율이 올라가면 내재가치는 내려가고, 내려가면 올라갑니다.
          <strong style={{ color: '#f59e0b' }}> 절대 공식이 아니라 '가정 기반 범위 추정'입니다.</strong>
        </div>
      </div>
    </div>
  );
};

// 업종별 유의사항 패널
const IndustryNotesPanel = ({ selectedIndustry }) => {
  const industryData = INDUSTRY_NOTES[selectedIndustry];
  
  if (!industryData) {
    return null;
  }

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: '1px solid rgba(139, 92, 246, 0.3)'
    }}>
      <h3 style={{ color: '#a78bfa', fontSize: '16px', fontWeight: '600', marginBottom: '16px' }}>
        🏭 업종별 유의사항: {industryData.name}
      </h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {industryData.notes.map((note, idx) => (
          <div key={idx} style={{
            padding: '10px 14px',
            background: 'rgba(0,0,0,0.2)',
            borderRadius: '8px',
            color: '#a0aec0',
            fontSize: '13px',
            lineHeight: '1.5',
            borderLeft: note.includes('💡') ? '3px solid #10b981' : '3px solid rgba(255,255,255,0.1)'
          }}>
            {note}
          </div>
        ))}
      </div>
    </div>
  );
};

// 투자 시나리오 탭 콘텐츠
const ScenarioBuilderContent = () => {
  const steps = [
    {
      number: '01',
      title: '투자 아이디어 발굴 (Idea Generation)',
      color: '#3b82f6',
      content: '스크리닝, 뉴스, 업계 트렌드, 포트폴리오 아이디어 등에서 시작',
      subStep: {
        title: '→ 사실 수집 (Fact Collection)',
        content: '재무제표, 사업보고서, 경쟁사 분석, 산업 데이터 수집'
      }
    },
    {
      number: '02',
      title: '투자 아이디어 검증 (Idea Validation)',
      color: '#8b5cf6',
      content: '수집한 사실을 바탕으로 가설을 세우고 검증',
      subStep: {
        title: '→ 유형 파악 (Identify Type)',
        content: '성장주 / 가치주 / 턴어라운드 / 자산주 / 배당주 등 투자 유형 결정'
      }
    },
    {
      number: '03',
      title: '시나리오 작성 (Scenario Building)',
      color: '#10b981',
      content: '복수의 미래를 가정하여 기대값과 리스크를 평가',
      details: [
        { label: 'Bull Case', desc: '최선의 시나리오 — 성장 가속, 마진 확대, 시장 점유율 증가' },
        { label: 'Base Case', desc: '가장 가능성 높은 시나리오 — 현 추세 유지' },
        { label: 'Bear Case', desc: '최악의 시나리오 — 경쟁 심화, 수요 감소, 마진 압박' },
        { label: '틀릴 확률', desc: '각 시나리오별 "내가 틀릴 수 있는 이유"를 명시' },
        { label: '트리거/관측지표', desc: '시나리오 전환을 알려주는 선행지표 정의 (ex: 매출성장률, 가동률, 수주잔고)' }
      ]
    },
    {
      number: '04',
      title: '밸류에이션 & 안전마진 (Valuation & MOS)',
      color: '#f59e0b',
      content: '각 시나리오별 내재가치를 산출하고 현재 주가와 비교',
      details: [
        { label: 'Equity Bond', desc: 'E/P(이익수익률) vs 국채수익률+프리미엄 비교' },
        { label: 'DCF', desc: 'FCF 기반 할인현금흐름으로 내재가치 범위 추정' },
        { label: 'MOS %', desc: '(내재가치 - 현재가) / 현재가 = 안전마진' }
      ],
      note: '💡 이 앱의 "PER 안전마진 판정" 및 "DCF 3-Scenario" 패널과 연동됩니다.'
    },
    {
      number: '05',
      title: '매수/매도 전략 (Entry/Exit Plan)',
      color: '#ec4899',
      content: '언제, 얼마나 살 것인지 / 목표가와 손절가 설정',
      details: [
        { label: '진입 전략', desc: '분할 매수, 지정가, 시장 상황에 따른 유연성' },
        { label: '목표가', desc: 'Base Case 내재가치 또는 특정 멀티플 도달 시' },
        { label: '손절가', desc: '투자 논리 붕괴 시, 또는 Bear Case 실현 시' }
      ]
    },
    {
      number: '06',
      title: '추적 & 매도 (Tracking & Exit)',
      color: '#ef4444',
      content: '정기적으로 가설을 검증하고, 필요시 포지션 조정',
      details: [
        { label: '정기 리뷰', desc: '분기 실적 발표 후 시나리오 재점검' },
        { label: '트리거 모니터링', desc: '정의한 관측지표가 시나리오 전환 신호를 주는지 확인' },
        { label: '종료 규칙', desc: '가설 검증 실패 시 손실 최소화하며 청산' }
      ]
    }
  ];

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      {/* 헤더 */}
      <div style={{
        background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
        borderRadius: '16px',
        padding: '24px',
        marginBottom: '24px',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        textAlign: 'center'
      }}>
        <h2 style={{ color: '#e0e0e0', fontSize: '24px', fontWeight: '700', marginBottom: '8px' }}>
          🧩 투자 시나리오 빌더 (Scenario Builder)
        </h2>
        <p style={{ color: '#888', fontSize: '14px', margin: 0 }}>
          체계적인 투자 프로세스를 위한 로직 트리
        </p>
      </div>

      {/* 스텝 카드들 */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {steps.map((step, idx) => (
          <div key={idx} style={{
            background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '16px',
            padding: '20px',
            border: `1px solid ${step.color}30`,
            borderLeft: `4px solid ${step.color}`,
            position: 'relative'
          }}>
            {/* 스텝 번호 */}
            <div style={{
              position: 'absolute',
              top: '-12px',
              left: '20px',
              background: step.color,
              color: '#fff',
              padding: '4px 12px',
              borderRadius: '12px',
              fontSize: '12px',
              fontWeight: '700'
            }}>
              STEP {step.number}
            </div>

            {/* 메인 콘텐츠 */}
            <div style={{ marginTop: '8px' }}>
              <h3 style={{ color: step.color, fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
                {step.title}
              </h3>
              <p style={{ color: '#a0aec0', fontSize: '13px', marginBottom: '12px' }}>
                {step.content}
              </p>

              {/* 서브스텝 */}
              {step.subStep && (
                <div style={{
                  marginLeft: '20px',
                  padding: '12px 16px',
                  background: 'rgba(0,0,0,0.2)',
                  borderRadius: '8px',
                  borderLeft: `2px solid ${step.color}50`
                }}>
                  <div style={{ color: step.color, fontSize: '13px', fontWeight: '600', marginBottom: '4px' }}>
                    {step.subStep.title}
                  </div>
                  <div style={{ color: '#888', fontSize: '12px' }}>
                    {step.subStep.content}
                  </div>
                </div>
              )}

              {/* 상세 항목 */}
              {step.details && (
                <div style={{
                  display: 'grid',
                  gap: '8px',
                  marginTop: '12px'
                }}>
                  {step.details.map((detail, dIdx) => (
                    <div key={dIdx} style={{
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '12px',
                      padding: '10px 14px',
                      background: 'rgba(0,0,0,0.2)',
                      borderRadius: '8px'
                    }}>
                      <span style={{
                        background: `${step.color}30`,
                        color: step.color,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        fontSize: '11px',
                        fontWeight: '600',
                        whiteSpace: 'nowrap'
                      }}>
                        {detail.label}
                      </span>
                      <span style={{ color: '#a0aec0', fontSize: '12px' }}>
                        {detail.desc}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* 노트 */}
              {step.note && (
                <div style={{
                  marginTop: '12px',
                  padding: '10px 14px',
                  background: 'rgba(16, 185, 129, 0.1)',
                  borderRadius: '8px',
                  color: '#10b981',
                  fontSize: '12px'
                }}>
                  {step.note}
                </div>
              )}
            </div>

            {/* 연결선 */}
            {idx < steps.length - 1 && (
              <div style={{
                position: 'absolute',
                bottom: '-16px',
                left: '50%',
                transform: 'translateX(-50%)',
                color: '#666',
                fontSize: '20px'
              }}>
                ↓
              </div>
            )}
          </div>
        ))}
      </div>

      {/* 하단 가이드 */}
      <div style={{
        marginTop: '32px',
        padding: '20px',
        background: 'rgba(245, 158, 11, 0.1)',
        borderRadius: '12px',
        border: '1px solid rgba(245, 158, 11, 0.3)'
      }}>
        <h4 style={{ color: '#f59e0b', fontSize: '14px', fontWeight: '600', marginBottom: '12px' }}>
          📌 핵심 원칙
        </h4>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ color: '#a0aec0', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#f59e0b' }}>•</span>
            숫자는 결론이 아니라 <strong style={{ color: '#f59e0b' }}>'가설 검증 재료'</strong>입니다.
          </div>
          <div style={{ color: '#a0aec0', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#f59e0b' }}>•</span>
            시나리오(Bull/Base/Bear) 없이 <strong style={{ color: '#f59e0b' }}>단일 숫자로 판단하지 마세요.</strong>
          </div>
          <div style={{ color: '#a0aec0', fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{ color: '#f59e0b' }}>•</span>
            추적 지표가 없으면 <strong style={{ color: '#f59e0b' }}>투자는 기대가 됩니다.</strong>
          </div>
        </div>
      </div>
    </div>
  );
};

// 메트릭 카드 컴포넌트
const MetricCard = ({ metricKey, data }) => {
  const info = METRIC_INFO[metricKey];
  if (!info) return null;

  const validData = data.filter(d => d[metricKey] !== null && d[metricKey] !== undefined && !isNaN(d[metricKey]) && isFinite(d[metricKey]));
  const latestValue = validData.length > 0 ? validData[validData.length - 1][metricKey] : null;
  const values = validData.map(d => d[metricKey]);
  const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const min = values.length > 0 ? Math.min(...values) : null;
  const max = values.length > 0 ? Math.max(...values) : null;

  const chartColor = latestValue !== null && latestValue >= 0 ? '#10b981' : '#ef4444';

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: '1px solid rgba(255,255,255,0.1)',
      boxShadow: '0 8px 32px rgba(0,0,0,0.3)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
        <div>
          <h3 style={{ color: '#e0e0e0', fontSize: '16px', fontWeight: '600', margin: 0 }}>{info.name}</h3>
          <p style={{ color: '#888', fontSize: '12px', margin: '4px 0 0 0' }}>{info.definition}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ 
            fontSize: '24px', 
            fontWeight: '700', 
            color: latestValue !== null && latestValue >= 0 ? '#10b981' : '#ef4444',
            fontFamily: 'monospace'
          }}>
            {formatValue(latestValue, info.format)}
          </div>
          <div style={{ color: '#666', fontSize: '11px' }}>Latest TTM</div>
        </div>
      </div>

      <div style={{ height: '160px', marginBottom: '16px' }}>
        {validData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
              <defs>
                <linearGradient id={`gradient-${metricKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColor} stopOpacity={0.3}/>
                  <stop offset="100%" stopColor={chartColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis 
                dataKey="period" 
                stroke="#666" 
                tick={{ fill: '#888', fontSize: 9 }}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                height={50}
              />
              <YAxis 
                stroke="#666" 
                tick={{ fill: '#888', fontSize: 10 }}
                tickLine={false}
                tickFormatter={(v) => formatChartLabel(v, info.format)}
                width={60}
              />
              <Tooltip 
                contentStyle={{ 
                  background: 'rgba(26,26,46,0.95)', 
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '8px',
                  color: '#e0e0e0'
                }}
                formatter={(value) => [formatValue(value, info.format), info.name]}
                labelFormatter={(label) => `TTM ending ${label}`}
              />
              <Area
                type="monotone"
                dataKey={metricKey}
                fill={`url(#gradient-${metricKey})`}
                stroke="none"
              />
              <Line
                type="monotone"
                dataKey={metricKey}
                stroke={chartColor}
                strokeWidth={2}
                dot={{ fill: chartColor, strokeWidth: 0, r: 2 }}
                activeDot={{ r: 5, fill: chartColor }}
                connectNulls={false}
              />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ 
            height: '100%', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            color: '#666',
            fontSize: '14px'
          }}>
            데이터 없음
          </div>
        )}
      </div>

      {validData.length > 0 && (
        <div style={{ 
          display: 'grid', 
          gridTemplateColumns: 'repeat(3, 1fr)', 
          gap: '12px',
          marginBottom: '16px',
          padding: '12px',
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '8px'
        }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#888', fontSize: '11px', marginBottom: '4px' }}>Average</div>
            <div style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', fontFamily: 'monospace' }}>
              {formatValue(avg, info.format)}
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#888', fontSize: '11px', marginBottom: '4px' }}>Min</div>
            <div style={{ color: '#ef4444', fontSize: '13px', fontWeight: '600', fontFamily: 'monospace' }}>
              {formatValue(min, info.format)}
            </div>
          </div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#888', fontSize: '11px', marginBottom: '4px' }}>Max</div>
            <div style={{ color: '#10b981', fontSize: '13px', fontWeight: '600', fontFamily: 'monospace' }}>
              {formatValue(max, info.format)}
            </div>
          </div>
        </div>
      )}

      <div style={{
        padding: '12px 16px',
        background: 'rgba(59, 130, 246, 0.1)',
        borderLeft: '3px solid #3b82f6',
        borderRadius: '0 8px 8px 0'
      }}>
        <div style={{ color: '#60a5fa', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>
          📊 해석 가이드
        </div>
        <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>
          {info.interpretation}
        </div>
      </div>
    </div>
  );
};

// ROIC vs WACC 비교 차트
const RoicWaccChart = ({ data, wacc }) => {
  const chartData = data.map(d => ({
    ...d,
    wacc: wacc
  }));

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: '1px solid rgba(255,255,255,0.1)'
    }}>
      <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', marginBottom: '16px' }}>
        ROIC vs WACC 비교 (TTM)
      </h3>
      <div style={{ height: '250px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartData} margin={{ top: 30, right: 30, left: 10, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis 
              dataKey="period" 
              stroke="#666" 
              tick={{ fill: '#888', fontSize: 10 }} 
              angle={-45}
              textAnchor="end"
            />
            <YAxis 
              stroke="#666" 
              tick={{ fill: '#888', fontSize: 11 }}
              tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
            />
            <Legend />
            <Tooltip 
              contentStyle={{ 
                background: 'rgba(26,26,46,0.95)', 
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                color: '#e0e0e0'
              }}
              formatter={(value) => [`${(value * 100).toFixed(2)}%`]}
            />
            <Line
              type="monotone"
              dataKey="roic"
              name="ROIC"
              stroke="#10b981"
              strokeWidth={2.5}
              dot={{ fill: '#10b981', r: 3 }}
            />
            <Line
              type="monotone"
              dataKey="wacc"
              name="WACC"
              stroke="#f59e0b"
              strokeWidth={2}
              strokeDasharray="5 5"
              dot={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div style={{
        padding: '12px 16px',
        background: 'rgba(245, 158, 11, 0.1)',
        borderLeft: '3px solid #f59e0b',
        borderRadius: '0 8px 8px 0',
        marginTop: '16px'
      }}>
        <div style={{ color: '#fbbf24', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>
          💡 가치창출 분석
        </div>
        <div style={{ color: '#a0aec0', fontSize: '13px', lineHeight: '1.5' }}>
          ROIC가 WACC를 초과하면 기업이 자본비용 이상의 수익을 창출하고 있어 가치를 창출합니다.
          반대의 경우 가치를 파괴하고 있을 수 있습니다.
        </div>
      </div>
    </div>
  );
};

// 듀퐁 분해 차트
const DuPontChart = ({ data }) => {
  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      padding: '20px',
      marginBottom: '20px',
      border: '1px solid rgba(255,255,255,0.1)'
    }}>
      <h3 style={{ color: '#e0e0e0', fontSize: '18px', fontWeight: '600', marginBottom: '8px' }}>
        DuPont ROE 분해 (3-Step) - TTM
      </h3>
      <p style={{ color: '#888', fontSize: '13px', marginBottom: '16px' }}>
        ROE = Profit Margin × Asset Turnover × Equity Multiplier
      </p>
      <div style={{ height: '280px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 30, right: 30, left: 10, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis 
              dataKey="period" 
              stroke="#666" 
              tick={{ fill: '#888', fontSize: 10 }}
              angle={-45}
              textAnchor="end"
            />
            <YAxis yAxisId="left" stroke="#666" tick={{ fill: '#888', fontSize: 11 }} />
            <YAxis yAxisId="right" orientation="right" stroke="#666" tick={{ fill: '#888', fontSize: 11 }} />
            <Legend />
            <Tooltip 
              contentStyle={{ 
                background: 'rgba(26,26,46,0.95)', 
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                color: '#e0e0e0'
              }}
            />
            <Line
              yAxisId="left"
              type="monotone"
              dataKey="profitMarginDupont"
              name="Profit Margin"
              stroke="#10b981"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="assetTurnoverDupont"
              name="Asset Turnover"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="equityMultiplier"
              name="Equity Multiplier"
              stroke="#f59e0b"
              strokeWidth={2}
              dot={{ r: 3 }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div style={{
        padding: '12px 16px',
        background: 'rgba(139, 92, 246, 0.1)',
        borderLeft: '3px solid #8b5cf6',
        borderRadius: '0 8px 8px 0',
        marginTop: '16px'
      }}>
        <div style={{ color: '#a78bfa', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>
          🔍 듀퐁 분석 해석
        </div>
        <div style={{ color: '#a0aec0', fontSize: '13px', lineHeight: '1.5' }}>
          ROE가 변동한 원인을 파악합니다. 마진 개선, 자산 효율 증가, 또는 레버리지 상승 중 
          어떤 요인이 주된 영향인지 분석하여 지속가능성을 판단합니다.
        </div>
      </div>
    </div>
  );
};

// 메인 앱
export default function FinancialDashboardTTM() {
  const [rawData, setRawData] = useState(null);
  const [calculatedData, setCalculatedData] = useState([]);
  const [activeTab, setActiveTab] = useState('growth');
  const [prices, setPrices] = useState({});
  const [dividends, setDividends] = useState({});
  const [selectedIndustry, setSelectedIndustry] = useState('');
  const [wacc, setWacc] = useState({
    costOfEquity: 0.10,
    costOfDebt: 0.05,
    taxRate: 0.21
  });
  const [valuationParams, setValuationParams] = useState({
    us10y: 0.045,
    riskPremium: 0.040,
    mosBuffer: 0.000
  });
  const [dcfParams, setDcfParams] = useState({
    gLow: 0.02,
    gBase: 0.05,
    gHigh: 0.08,
    years: 10,
    gTerminal: 0.025
  });
  const [fileName, setFileName] = useState('');
  const [quarters, setQuarters] = useState([]);

  // 값 파싱 헬퍼
  const parseValue = (val) => {
    if (val === null || val === undefined || val === '-' || val === 'NM' || val === '') return null;
    const num = parseFloat(val);
    return isNaN(num) ? null : num;
  };

  // 파일 처리
  const handleFileUpload = useCallback((event) => {
    const file = event.target.files[0];
    if (!file) return;
    
    setFileName(file.name);
    const reader = new FileReader();
    
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        
        const sheets = {};
        workbook.SheetNames.forEach(name => {
          const ws = workbook.Sheets[name];
          const jsonData = XLSX.utils.sheet_to_json(ws);
          
          const transformed = {};
          const quarterCols = Object.keys(jsonData[0] || {}).filter(k => k !== 'Account / Period');
          
          jsonData.forEach(row => {
            const account = row['Account / Period'];
            transformed[account] = {};
            quarterCols.forEach(q => {
              transformed[account][q] = row[q];
            });
          });
          
          sheets[name.toLowerCase()] = transformed;
          if (quarterCols.length > 0 && !sheets._quarters) {
            sheets._quarters = quarterCols;
          }
        });
        
        setRawData(sheets);
        setQuarters(sheets._quarters || []);
        processData(sheets, prices, wacc, valuationParams, dividends);
      } catch (err) {
        console.error('파일 처리 오류:', err);
        alert('파일을 처리하는 중 오류가 발생했습니다: ' + err.message);
      }
    };
    
    reader.readAsArrayBuffer(file);
  }, [prices, wacc, valuationParams, dividends]);

  // TTM 데이터 처리
  const processData = useCallback((sheets, priceData, waccData, valParams, dividendData) => {
    if (!sheets || !sheets._quarters) return;

    const allQuarters = sheets._quarters;
    const incomeStmt = sheets['income statement'] || {};
    const balanceSheet = sheets['balance sheet'] || {};
    const cashflow = sheets['cash flow statement'] || {};

    if (allQuarters.length < 4) {
      alert('TTM 계산을 위해 최소 4분기 데이터가 필요합니다.');
      return;
    }

    const result = [];

    for (let i = 3; i < allQuarters.length; i++) {
      const currentQ = allQuarters[i];
      const ttmQuarters = [allQuarters[i-3], allQuarters[i-2], allQuarters[i-1], allQuarters[i]];
      
      const prevYearIdx = i - 4;
      const hasPrevYear = prevYearIdx >= 3;
      const prevTtmQuarters = hasPrevYear 
        ? [allQuarters[prevYearIdx-3], allQuarters[prevYearIdx-2], allQuarters[prevYearIdx-1], allQuarters[prevYearIdx]]
        : null;

      // 1년 전 주식수 (Shareholder Yield 계산용)
      const prevYearSharesIdx = i - 4;
      const prevYearShares = prevYearSharesIdx >= 0 
        ? parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[allQuarters[prevYearSharesIdx]]) 
        : null;

      const sumTTM = (account) => {
        return ttmQuarters.reduce((sum, q) => {
          const val = parseValue(incomeStmt[account]?.[q]);
          return sum + (val || 0);
        }, 0);
      };

      const sumTTMCF = (account) => {
        return ttmQuarters.reduce((sum, q) => {
          const val = parseValue(cashflow[account]?.[q]);
          return sum + (val || 0);
        }, 0);
      };

      const sumPrevTTM = (account) => {
        if (!prevTtmQuarters) return null;
        return prevTtmQuarters.reduce((sum, q) => {
          const val = parseValue(incomeStmt[account]?.[q]);
          return sum + (val || 0);
        }, 0);
      };

      const sumPrevTTMCF = (account) => {
        if (!prevTtmQuarters) return null;
        return prevTtmQuarters.reduce((sum, q) => {
          const val = parseValue(cashflow[account]?.[q]);
          return sum + (val || 0);
        }, 0);
      };

      const getBSValue = (account) => parseValue(balanceSheet[account]?.[currentQ]);

      const revenue = sumTTM('Revenue');
      const ebit = sumTTM('Operating Income');
      const netIncome = sumTTM('Net Income to Stockholders');
      const netIncomeCommon = sumTTM('Net Income to Common Excl Extra Items') || netIncome;
      const ebt = sumTTM('EBT, Incl. Unusual Items');
      const taxExpense = sumTTM('Income Tax Expense');
      const interestExpense = Math.abs(sumTTM('Net Interest Expenses') || 0);
      const shares = parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[currentQ]) || 0;
      const epsTTM = sumTTM('Basic EPS (Cont. Ops)');

      const totalAssets = getBSValue('Total Assets') || 0;
      const commonEquity = getBSValue('Common Equity') || 0;
      const totalEquity = getBSValue('Total Equity') || 0;
      const totalLiabilities = getBSValue('Total Liabilities') || 0;
      const cash = getBSValue('Cash And Equivalents') || 0;
      const longTermDebt = getBSValue('Long-term Debt') || 0;
      const ppe = getBSValue('Property Plant And Equipment, Net') || 0;
      const goodwill = getBSValue('Goodwill') || 0;
      const intangibles = getBSValue('Other Intangibles') || 0;
      
      // Accounts Receivable 추가
      const accountsReceivable = getBSValue('Accounts Receivable') || getBSValue('Trade Receivables') || getBSValue('Receivables') || 0;

      const cfo = sumTTMCF('Cash from Operations');
      const capex = Math.abs(sumTTMCF('Capital Expenditures') || 0);
      const da = sumTTMCF('Depreciation & Amortization (CF)');
      const leveredFcfFromCF = sumTTMCF('Levered Free Cash Flow');
      const interestPaid = Math.abs(sumTTMCF('Cash Interest Paid') || 0);

      const ebitda = ebit + da;
      const taxRate = ebt > 0 && taxExpense !== null ? Math.abs(taxExpense) / ebt : waccData.taxRate;
      const nopat = ebit * (1 - taxRate);
      const totalDebt = longTermDebt;
      const investedCapital = totalDebt + commonEquity - cash;
      const fcf = cfo - capex;
      const leveredFcf = leveredFcfFromCF || (cfo - capex - interestPaid);

      const prevRevenue = sumPrevTTM('Revenue');
      const prevEbit = sumPrevTTM('Operating Income');
      const prevEps = sumPrevTTM('Basic EPS (Cont. Ops)');
      const prevEbitda = prevEbit !== null ? prevEbit + (sumPrevTTMCF('Depreciation & Amortization (CF)') || 0) : null;

      const revenueGrowth = prevRevenue && prevRevenue !== 0 ? (revenue - prevRevenue) / Math.abs(prevRevenue) : null;
      const ebitGrowth = prevEbit && prevEbit !== 0 ? (ebit - prevEbit) / Math.abs(prevEbit) : null;
      const epsGrowth = prevEps && prevEps !== 0 ? (epsTTM - prevEps) / Math.abs(prevEps) : null;
      const ebitdaGrowth = prevEbitda && prevEbitda !== 0 ? (ebitda - prevEbitda) / Math.abs(prevEbitda) : null;

      const E = commonEquity;
      const D = totalDebt;
      const V = E + D;
      const calculatedWacc = V > 0 ? 
        (E / V) * waccData.costOfEquity + (D / V) * waccData.costOfDebt * (1 - waccData.taxRate) : 
        waccData.costOfEquity;

      const price = priceData[currentQ] ? parseFloat(priceData[currentQ]) : null;
      const marketCap = price && shares ? price * shares : null;
      const ev = marketCap !== null ? marketCap + totalDebt - cash : null;
      const bps = shares > 0 ? commonEquity / shares : null;
      const eps = shares > 0 ? netIncome / shares : epsTTM;

      // 신규 밸류에이션 지표 계산
      const requiredReturn = valParams.us10y + valParams.riskPremium + valParams.mosBuffer;
      const earningsYield = price && eps > 0 ? eps / price : null;
      const fairPerCeiling = requiredReturn > 0 ? 1 / requiredReturn : null;
      const yieldSpread = earningsYield !== null ? earningsYield - requiredReturn : null;
      const isPerSafeMargin = earningsYield !== null && earningsYield >= requiredReturn;

      // 배당 관련 계산
      const annualDividend = dividendData[currentQ] ? parseFloat(dividendData[currentQ]) : null;
      const dividendYield = price && annualDividend ? annualDividend / price : null;
      const dividendPayout = eps > 0 && annualDividend ? annualDividend / eps : null;

      // FCF Yield, EV/FCF
      const fcfYield = marketCap && fcf ? fcf / marketCap : null;
      const evFcf = ev && fcf > 0 ? ev / fcf : null;

      // Shareholder Yield (Dividend Yield + Buyback Yield)
      const buybackYield = shares && prevYearShares && prevYearShares > 0 
        ? (prevYearShares - shares) / prevYearShares 
        : null;
      const shareholderYield = dividendYield !== null 
        ? dividendYield + (buybackYield || 0) 
        : buybackYield;

      // PEG
      const peg = eps > 0 && price && epsGrowth && epsGrowth > 0 
        ? (price / eps) / (epsGrowth * 100) 
        : null;

      // Receivables Turnover 계산 추가
      const receivablesTurnover = revenue > 0 && accountsReceivable > 0 
        ? revenue / accountsReceivable 
        : null;

      result.push({
        period: currentQ,
        ttmQuarters: ttmQuarters.join(', '),
        revenueTTM: revenue,
        ebitTTM: ebit,
        netIncomeTTM: netIncome,
        ebitdaTTM: ebitda,
        cfoTTM: cfo,
        fcfTTM: fcf,
        revenueGrowth,
        epsGrowth,
        ebitGrowth,
        ebitdaGrowth,
        operatingMargin: revenue > 0 ? ebit / revenue : null,
        netProfitMargin: revenue > 0 ? netIncome / revenue : null,
        ebitdaMargin: revenue > 0 ? ebitda / revenue : null,
        roe: commonEquity > 0 ? netIncomeCommon / commonEquity : null,
        roa: totalAssets > 0 ? netIncome / totalAssets : null,
        roic: investedCapital > 0 ? nopat / investedCapital : null,
        totalAssetTurnover: totalAssets > 0 ? revenue / totalAssets : null,
        ppeTurnover: ppe > 0 ? revenue / ppe : null,
        receivablesTurnover,
        debtToEquity: totalEquity > 0 ? totalLiabilities / totalEquity : null,
        interestCoverage: interestExpense > 0 ? ebit / interestExpense : null,
        leverageRatio: totalAssets > 0 ? totalDebt / totalAssets : null,
        operatingCashFlow: cfo,
        freeCashFlow: fcf,
        leveredFCF: leveredFcf,
        fcfMargin: revenue > 0 ? fcf / revenue : null,
        eps,
        bps,
        per: price && eps > 0 ? price / eps : null,
        pbr: price && bps > 0 ? price / bps : null,
        marketCap,
        ev,
        evEbit: ev !== null && ebit > 0 ? ev / ebit : null,
        evEbitda: ev !== null && ebitda > 0 ? ev / ebitda : null,
        // 신규 밸류에이션 지표
        earningsYield,
        requiredReturn,
        fairPerCeiling,
        yieldSpread,
        isPerSafeMargin,
        dividendYield,
        annualDividend,
        dividendPayout,
        fcfYield,
        evFcf,
        shareholderYield,
        buybackYield,
        peg,
        // 듀퐁
        profitMarginDupont: revenue > 0 ? netIncome / revenue : null,
        assetTurnoverDupont: totalAssets > 0 ? revenue / totalAssets : null,
        equityMultiplier: commonEquity > 0 ? totalAssets / commonEquity : null,
        taxBurden: ebt > 0 ? netIncome / ebt : null,
        interestBurden: ebit > 0 ? ebt / ebit : null,
        // 고급
        croic: investedCapital > 0 ? fcf / investedCapital : null,
        capexRatio: revenue > 0 ? capex / revenue : null,
        qualityOfEarnings: netIncome > 0 ? cfo / netIncome : null,
        debtToEbitda: ebitda > 0 ? totalDebt / ebitda : null,
        intangiblesRatio: totalAssets > 0 ? (goodwill + intangibles) / totalAssets : null,
        cashRatio: totalAssets > 0 ? cash / totalAssets : null,
        roicWaccSpread: investedCapital > 0 ? (nopat / investedCapital) - calculatedWacc : null,
        calculatedWacc,
        price,
        shares
      });
    }

    setCalculatedData(result);
  }, []);

  const handlePriceChange = useCallback((quarter, value) => {
    const newPrices = { ...prices, [quarter]: value };
    setPrices(newPrices);
    if (rawData) {
      processData(rawData, newPrices, wacc, valuationParams, dividends);
    }
  }, [prices, rawData, wacc, valuationParams, dividends, processData]);

  const handleDividendChange = useCallback((quarter, value) => {
    const newDividends = { ...dividends, [quarter]: value };
    setDividends(newDividends);
    if (rawData) {
      processData(rawData, prices, wacc, valuationParams, newDividends);
    }
  }, [dividends, rawData, prices, wacc, valuationParams, processData]);

  const handleWaccChange = useCallback((field, value) => {
    const newWacc = { ...wacc, [field]: parseFloat(value) || 0 };
    setWacc(newWacc);
    if (rawData) {
      processData(rawData, prices, newWacc, valuationParams, dividends);
    }
  }, [wacc, rawData, prices, valuationParams, dividends, processData]);

  const handleValuationParamsChange = useCallback((field, value) => {
    const newParams = { ...valuationParams, [field]: parseFloat(value) || 0 };
    setValuationParams(newParams);
    if (rawData) {
      processData(rawData, prices, wacc, newParams, dividends);
    }
  }, [valuationParams, rawData, prices, wacc, dividends, processData]);

  const ttmPeriods = calculatedData.map(d => d.period);

  const tabs = [
    { id: 'growth', name: '성장성', icon: '📈' },
    { id: 'profitability', name: '수익성', icon: '💰' },
    { id: 'efficiency', name: '효율성', icon: '⚡' },
    { id: 'solvency', name: '안정성', icon: '🛡️' },
    { id: 'cashflow', name: '현금흐름', icon: '💵' },
    { id: 'valuation', name: '밸류에이션', icon: '📊' },
    { id: 'dupont', name: '듀퐁분석', icon: '🔍' },
    { id: 'advanced', name: '고급지표', icon: '🎯' },
    { id: 'scenario', name: '투자 시나리오', icon: '🧩' },
    { id: 'rawttm', name: 'TTM 원본', icon: '📋' }
  ];

  const metricsByTab = {
    growth: ['revenueGrowth', 'epsGrowth', 'ebitGrowth', 'ebitdaGrowth'],
    profitability: ['operatingMargin', 'netProfitMargin', 'ebitdaMargin', 'roe', 'roa', 'roic'],
    efficiency: ['totalAssetTurnover', 'ppeTurnover', 'receivablesTurnover'],
    solvency: ['debtToEquity', 'interestCoverage', 'leverageRatio'],
    cashflow: ['operatingCashFlow', 'freeCashFlow', 'leveredFCF', 'fcfMargin'],
    valuation: ['per', 'pbr', 'earningsYield', 'dividendYield', 'fcfYield', 'evFcf', 'dividendPayout', 'shareholderYield', 'peg', 'evEbit', 'evEbitda', 'marketCap', 'ev', 'eps', 'bps'],
    dupont: ['profitMarginDupont', 'assetTurnoverDupont', 'equityMultiplier', 'taxBurden', 'interestBurden'],
    advanced: ['croic', 'capexRatio', 'qualityOfEarnings', 'debtToEbitda', 'intangiblesRatio', 'cashRatio', 'roicWaccSpread'],
    rawttm: ['revenueTTM', 'ebitTTM', 'netIncomeTTM']
  };

  return (
    <div style={{
      width: '100%',
      minHeight: '100vh',
      minHeight: '100dvh',
      margin: 0,
      padding: 0,
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
      fontFamily: "'Inter', -apple-system, BlinkMacSystemFont, sans-serif",
      color: '#e0e0e0',
      overflowX: 'hidden'
    }}>
      {/* 헤더 */}
      <header style={{
        padding: '20px 24px',
        borderBottom: '1px solid rgba(255,255,255,0.1)',
        background: 'rgba(0,0,0,0.3)',
        backdropFilter: 'blur(10px)'
      }}>
        <h1 style={{
          fontSize: '24px',
          fontWeight: '700',
          background: 'linear-gradient(135deg, #60a5fa, #a78bfa, #f472b6)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          margin: 0
        }}>
          Financial Statement Analyzer (TTM)
        </h1>
        <p style={{ color: '#888', margin: '6px 0 0 0', fontSize: '13px' }}>
          분기 데이터 기반 연환산(Trailing Twelve Months) 재무지표 대시보드 + Buffett Equity Bond 밸류에이션
        </p>
      </header>

      {/* 배너 카드 */}
      <BannerCardsRow />

      <div style={{ 
        display: 'flex', 
        width: '100%',
        minHeight: 'calc(100vh - 150px)',
        minHeight: 'calc(100dvh - 150px)'
      }}>
        {/* 사이드바 */}
        <aside style={{
          width: '340px',
          minWidth: '340px',
          flexShrink: 0,
          padding: '20px',
          borderRight: '1px solid rgba(255,255,255,0.1)',
          background: 'rgba(0,0,0,0.2)',
          overflowY: 'auto',
          maxHeight: 'calc(100vh - 150px)'
        }}>
          {/* 파일 업로드 */}
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
              📁 분기 데이터 파일 업로드
            </h3>
            <label style={{
              display: 'block',
              padding: '14px',
              border: '2px dashed rgba(255,255,255,0.2)',
              borderRadius: '10px',
              textAlign: 'center',
              cursor: 'pointer',
              background: 'rgba(59, 130, 246, 0.1)'
            }}>
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={handleFileUpload}
                style={{ display: 'none' }}
              />
              <div style={{ color: '#60a5fa', fontSize: '12px' }}>
                {fileName || '엑셀 파일을 선택하세요 (.xlsx)'}
              </div>
            </label>
          </div>

          {/* 데이터 정보 */}
          {quarters.length > 0 && (
            <div style={{ 
              marginBottom: '20px',
              padding: '10px',
              background: 'rgba(16, 185, 129, 0.1)',
              borderRadius: '8px',
              border: '1px solid rgba(16, 185, 129, 0.3)'
            }}>
              <div style={{ color: '#10b981', fontSize: '11px', fontWeight: '600', marginBottom: '6px' }}>
                ✅ 데이터 로드 완료
              </div>
              <div style={{ color: '#888', fontSize: '10px' }}>
                {quarters.length}개 분기 | TTM: {calculatedData.length}개 기간
              </div>
            </div>
          )}

          {/* PER 안전마진 입력 */}
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
              📐 PER 안전마진 설정 (Equity Bond)
            </h3>
            <div style={{
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '8px',
              padding: '12px'
            }}>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  US10Y 국채수익률
                </label>
                <input
                  type="number"
                  step="0.001"
                  value={valuationParams.us10y}
                  onChange={(e) => handleValuationParamsChange('us10y', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  Risk Premium (주식 위험 프리미엄)
                </label>
                <input
                  type="number"
                  step="0.001"
                  value={valuationParams.riskPremium}
                  onChange={(e) => handleValuationParamsChange('riskPremium', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  MOS Buffer (추가 안전마진)
                </label>
                <input
                  type="number"
                  step="0.001"
                  value={valuationParams.mosBuffer}
                  onChange={(e) => handleValuationParamsChange('mosBuffer', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div style={{
                padding: '8px',
                background: 'rgba(245, 158, 11, 0.1)',
                borderRadius: '6px',
                textAlign: 'center'
              }}>
                <span style={{ color: '#888', fontSize: '10px' }}>요구수익률: </span>
                <span style={{ color: '#f59e0b', fontSize: '13px', fontWeight: '600' }}>
                  {((valuationParams.us10y + valuationParams.riskPremium + valuationParams.mosBuffer) * 100).toFixed(1)}%
                </span>
                <span style={{ color: '#888', fontSize: '10px', marginLeft: '8px' }}>허용PER: </span>
                <span style={{ color: '#3b82f6', fontSize: '13px', fontWeight: '600' }}>
                  {(1 / (valuationParams.us10y + valuationParams.riskPremium + valuationParams.mosBuffer)).toFixed(1)}x
                </span>
              </div>
            </div>
          </div>

          {/* 업종 선택 */}
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
              🏭 업종 선택 (Industry)
            </h3>
            <select
              value={selectedIndustry}
              onChange={(e) => setSelectedIndustry(e.target.value)}
              style={{
                width: '100%',
                padding: '10px 12px',
                background: 'rgba(255,255,255,0.05)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                color: '#e0e0e0',
                fontSize: '12px'
              }}
            >
              <option value="">-- 업종 선택 --</option>
              {Object.entries(INDUSTRY_NOTES).map(([key, val]) => (
                <option key={key} value={key}>{val.name}</option>
              ))}
            </select>
          </div>

          {/* 주가 입력 - 12분기로 확대 */}
          {ttmPeriods.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
                💹 분기별 주가 입력
              </h3>
              <div style={{ 
                maxHeight: '220px', 
                overflowY: 'auto',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '8px',
                padding: '10px'
              }}>
                {ttmPeriods.slice(-12).reverse().map(period => (
                  <div key={period} style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '6px',
                    gap: '6px'
                  }}>
                    <span style={{ color: '#888', fontSize: '11px', width: '60px' }}>{period}</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Price"
                      value={prices[period] || ''}
                      onChange={(e) => handlePriceChange(period, e.target.value)}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '5px',
                        color: '#e0e0e0',
                        fontSize: '12px'
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 배당금 입력 - 12분기로 확대 */}
          {ttmPeriods.length > 0 && (
            <div style={{ marginBottom: '20px' }}>
              <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
                💰 연간 배당금 입력 (Annual DPS)
              </h3>
              <div style={{ 
                maxHeight: '220px', 
                overflowY: 'auto',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '8px',
                padding: '10px'
              }}>
                {ttmPeriods.slice(-12).reverse().map(period => (
                  <div key={period} style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    marginBottom: '6px',
                    gap: '6px'
                  }}>
                    <span style={{ color: '#888', fontSize: '11px', width: '60px' }}>{period}</span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="DPS"
                      value={dividends[period] || ''}
                      onChange={(e) => handleDividendChange(period, e.target.value)}
                      style={{
                        flex: 1,
                        padding: '6px 10px',
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.1)',
                        borderRadius: '5px',
                        color: '#e0e0e0',
                        fontSize: '12px'
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* WACC 입력 */}
          <div style={{ marginBottom: '20px' }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600', marginBottom: '10px' }}>
              📐 WACC 설정
            </h3>
            <div style={{
              background: 'rgba(0,0,0,0.2)',
              borderRadius: '8px',
              padding: '12px'
            }}>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  Cost of Equity (Re)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={wacc.costOfEquity}
                  onChange={(e) => handleWaccChange('costOfEquity', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div style={{ marginBottom: '10px' }}>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  Cost of Debt (Rd)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={wacc.costOfDebt}
                  onChange={(e) => handleWaccChange('costOfDebt', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
              <div>
                <label style={{ color: '#888', fontSize: '11px', display: 'block', marginBottom: '4px' }}>
                  Tax Rate
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={wacc.taxRate}
                  onChange={(e) => handleWaccChange('taxRate', e.target.value)}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    background: 'rgba(255,255,255,0.05)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: '6px',
                    color: '#e0e0e0',
                    fontSize: '12px',
                    boxSizing: 'border-box'
                  }}
                />
              </div>
            </div>
          </div>
        </aside>

        {/* 메인 콘텐츠 */}
        <main style={{ 
          flex: 1, 
          minWidth: 0,
          padding: '20px', 
          overflowY: 'auto',
          background: 'transparent'
        }}>
          {calculatedData.length === 0 ? (
            <div style={{
              height: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#666'
            }}>
              <div style={{ fontSize: '56px', marginBottom: '20px' }}>📊</div>
              <h2 style={{ color: '#888', fontSize: '18px', fontWeight: '500', marginBottom: '8px' }}>
                분기별 재무제표 파일을 업로드하세요
              </h2>
              <p style={{ color: '#666', fontSize: '13px', textAlign: 'center' }}>
                Income Statement, Balance Sheet, Cash Flow Statement 시트가 포함된 엑셀 파일
              </p>
            </div>
          ) : (
            <>
              {/* 탭 네비게이션 */}
              <div style={{
                display: 'flex',
                gap: '6px',
                marginBottom: '20px',
                flexWrap: 'wrap',
                padding: '4px',
                background: 'rgba(0,0,0,0.2)',
                borderRadius: '10px'
              }}>
                {tabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    style={{
                      padding: '8px 14px',
                      background: activeTab === tab.id 
                        ? 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)' 
                        : 'transparent',
                      border: 'none',
                      borderRadius: '6px',
                      color: activeTab === tab.id ? '#fff' : '#888',
                      fontSize: '12px',
                      fontWeight: '500',
                      cursor: 'pointer'
                    }}
                  >
                    {tab.icon} {tab.name}
                  </button>
                ))}
              </div>

              {/* 시나리오 탭 콘텐츠 */}
              {activeTab === 'scenario' && (
                <ScenarioBuilderContent />
              )}

              {/* 업종별 유의사항 (밸류에이션 탭에서만) */}
              {activeTab === 'valuation' && selectedIndustry && (
                <IndustryNotesPanel selectedIndustry={selectedIndustry} />
              )}

              {/* 안전마진 판정 패널 (밸류에이션 탭에서만) */}
              {activeTab === 'valuation' && (
                <>
                  <SafetyMarginPanel 
                    data={calculatedData} 
                    valuationParams={valuationParams}
                  />
                  <IntrinsicValuePanel
                    data={calculatedData}
                    dcfParams={dcfParams}
                    setDcfParams={setDcfParams}
                    valuationParams={valuationParams}
                  />
                </>
              )}

              {/* 지표 카드들 */}
              {activeTab !== 'scenario' && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(450px, 1fr))',
                  gap: '16px'
                }}>
                  {metricsByTab[activeTab]?.map(metricKey => (
                    <MetricCard
                      key={metricKey}
                      metricKey={metricKey}
                      data={calculatedData}
                    />
                  ))}
                </div>
              )}

              {/* ROIC vs WACC 차트 (고급지표 탭) */}
              {activeTab === 'advanced' && (
                <RoicWaccChart 
                  data={calculatedData} 
                  wacc={calculatedData.length > 0 ? calculatedData[calculatedData.length - 1].calculatedWacc : wacc.costOfEquity}
                />
              )}

              {/* 듀퐁 분해 차트 (듀퐁 탭) */}
              {activeTab === 'dupont' && (
                <DuPontChart data={calculatedData} />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}