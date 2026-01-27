import React, { useState, useCallback, useEffect, useRef } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart, Area, Bar, BarChart, ReferenceLine } from 'recharts';

// ============================================
// API URL
// ============================================
const API_URL = '/api/sheets';

// ============================================
// 유틸리티 함수들
// ============================================
const convertPeriod = (period) => {
  if (!period) return period;
  const match = String(period).match(/(\d{4})-(\d)Q/);
  if (match) return `Q${match[2]} ${match[1]}`;
  return period;
};

const parseValue = (val) => {
  if (val === null || val === undefined || val === '' || val === '-' || val === 'NM') return null;
  let str = String(val).trim();
  const isNegativeParen = /^\([\d,.]+\)$/.test(str);
  if (isNegativeParen) {
    str = '-' + str.replace(/[()]/g, '');
  }
  str = str.replace(/[$%,]/g, '');
  const num = parseFloat(str);
  return isNaN(num) ? null : num;
};

const formatValue = (value, format) => {
  if (value === null || value === undefined || isNaN(value) || !isFinite(value)) return 'N/A';
  switch (format) {
    case 'percent': return `${(value * 100).toFixed(2)}%`;
    case 'times': return `${value.toFixed(2)}x`;
    case 'currency': return `$${value.toFixed(2)}`;
    case 'number': return Math.abs(value) >= 1000 ? `${(value / 1000).toFixed(1)}B` : value.toFixed(1);
    case 'years': return `${value}년`;
    default: return value.toFixed(2);
  }
};

const formatChartLabel = (value, format) => {
  if (value === null || value === undefined || isNaN(value) || !isFinite(value)) return '';
  switch (format) {
    case 'percent': return `${(value * 100).toFixed(1)}%`;
    case 'times': return `${value.toFixed(1)}x`;
    case 'currency': return `$${value.toFixed(2)}`;
    case 'number': return Math.abs(value) >= 1000 ? `${(value / 1000).toFixed(0)}B` : value.toFixed(0);
    default: return value.toFixed(1);
  }
};

// ============================================
// 배너 콘텐츠 상수
// ============================================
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
  },
  scenario: {
    title: '🎯 데이터 기반 사이클 투자 시나리오 프로세스',
    steps: [
      {
        step: 'STEP 01',
        title: '시그널 포착 및 아이디어 발굴 (Signal Search)',
        quote: '"투자의 기회는 변화하는 키워드 속에 숨어 있습니다."',
        task: '시장의 노이즈 속에서 유의미한 투자 시그널을 필터링하고 팩트 체크를 진행합니다.',
        keywords: [
          { category: '가격 변동 (Price)', items: ['판가 인상', '단가 인상', '가격 급등', '가격 급락(과매도)', '스프레드 확대'] },
          { category: '수량/수급 (Volume)', items: ['증설 공시(CAPEX)', '수주 잔고 증가', '쇼티지(공급부족)', '가동률 상승'] },
          { category: '이벤트 (Event)', items: ['내부자 매수', '최대주주 변경', '흑자 전환', '자사주 매입/소각'] }
        ]
      },
      {
        step: 'STEP 02',
        title: '시나리오 모델링 및 목표가 산정 (Valuation Modeling)',
        quote: '"미래는 확정이 아닌 확률입니다. 3가지 시나리오로 미래를 그립니다."',
        task: '기업이 처한 상황을 Bull(최상) / Base(기본) / Bear(최악)로 나누어 1년 뒤 예상 주가(Target Price)를 산정합니다.',
        scenarios: [
          { icon: '🔴', name: 'Bull (최상)', desc: 'P(가격)와 Q(수량)가 모두 상승, 멀티플 확장.' },
          { icon: '🟡', name: 'Base (기본)', desc: '현재 컨센서스 유지 또는 완만한 성장.' },
          { icon: '🔵', name: 'Bear (최악)', desc: '경기 침체로 인한 수요 둔화, 멀티플 축소.' }
        ]
      },
      {
        step: 'STEP 03',
        title: '기대수익률 계산 및 의사결정 (Expected Return)',
        quote: '"확률 가중 평균을 통해 \'이길 확률\'이 높은 게임에만 참여합니다."',
        task: '각 시나리오의 확률과 예상 수익률을 조합하여 최종 기대수익률을 도출합니다.',
        example: {
          basePrice: '10,000원',
          table: [
            { scenario: 'Bull', weight: '30%', target: '20,000원', return: '+100%', contribution: '+30%' },
            { scenario: 'Base', weight: '50%', target: '12,000원', return: '+20%', contribution: '+10%' },
            { scenario: 'Bear', weight: '20%', target: '7,000원', return: '-30%', contribution: '-6%' }
          ],
          result: { totalWeight: '∑ 100%', expectedReturn: '34%', decision: '매수 적합' },
          note: '※ 기대수익률 > 목표 요구 수익률(예: 15%) 일 때만 전략 수립'
        }
      },
      {
        step: 'STEP 04',
        title: '전략 수립 및 추적 (Action & Monitoring)',
        quote: '"예측보다는 대응입니다. 가설의 유효성을 끝까지 추적합니다."',
        task: '안전마진이 확보된 가격대에서 진입하고, 최초 수립한 가설을 지속적으로 검증합니다.',
        actions: [
          { label: '매수/매도', desc: '산출된 기대수익률에 따라 비중 결정 및 분할 매수.' },
          { label: '추적 (Tracking)', desc: '분기 실적 및 뉴스를 통해 Bull/Bear 시나리오 중 어디로 흐르는지 모니터링.' },
          { label: '대응', desc: '가설 훼손(Bear 시나리오 확정) 시 즉시 매도, 목표가(Bull) 도달 시 이익 실현.' }
        ]
      }
    ]
  }
};

// ============================================
// 지표 정보 상수 (툴팁용)
// ============================================
const METRIC_INFO = {
  // 성장성
  revenueGrowth: {
    name: '매출 성장률(YoY)',
    definition: '전년 대비 매출 증가율 (TTM 기준)',
    interpretation: '지속적으로 플러스이면 기업 외형이 성장 중. 급격한 변동은 경기/일회성 요인 점검 필요.',
    format: 'percent'
  },
  epsGrowth: {
    name: 'EPS 성장률(YoY)',
    definition: '전년 대비 주당순이익 증가율 (TTM 기준)',
    interpretation: '장기적으로 꾸준히 증가하면 이익 성장과 주주가치 개선 가능성. 감소가 반복되면 이익 구조 점검.',
    format: 'percent'
  },
  ebitGrowth: {
    name: 'EBIT 성장률(YoY)',
    definition: '전년 대비 영업이익 증가율 (TTM 기준)',
    interpretation: '매출보다 빠르게 증가하면 레버리지 효과(마진 개선) 가능. 감소하면 비용 구조/경쟁 심화 체크.',
    format: 'percent'
  },
  ebitdaGrowth: {
    name: 'EBITDA 성장률(YoY)',
    definition: '전년 대비 EBITDA 증가율 (TTM 기준)',
    interpretation: '현금창출력(감가상각 이전) 성장 확인. 큰 변동은 비용/일회성/회계 분류 변화 점검.',
    format: 'percent'
  },
  // 수익성
  grossMargin: {
    name: '매출총이익률(Gross Margin)',
    definition: '매출총이익 / 매출 (TTM)',
    interpretation: '원가 관리 능력을 보여줌. 하락 시 원자재/인건비 상승 또는 가격경쟁력 약화 가능성.',
    format: 'percent'
  },
  operatingMargin: {
    name: '영업이익률(Operating Margin)',
    definition: '영업이익률 (본업 마진) = EBIT / Revenue (TTM)',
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
    name: 'EBITDA 마진',
    definition: 'EBITDA 마진 = EBITDA / Revenue (TTM)',
    interpretation: '감가상각 영향을 제거한 수익성. 자본집약 업종 비교에 유용.',
    format: 'percent'
  },
  roe: {
    name: '자기자본이익률(ROE)',
    definition: 'ROE = Net Income (TTM) / Common Equity',
    interpretation: '높고 안정적이면 자본 효율 우수. 레버리지로 ROE가 높아질 수 있어 부채비율과 함께 확인.',
    format: 'percent'
  },
  roa: {
    name: '총자산이익률(ROA)',
    definition: 'ROA = Net Income (TTM) / Total Assets',
    interpretation: '자산 대비 이익창출력. 자산이 큰 업종은 상대적으로 낮을 수 있으니 업종 비교가 중요.',
    format: 'percent'
  },
  roic: {
    name: '투하자본이익률(ROIC)',
    definition: 'ROIC = NOPAT (TTM) / Invested Capital (장기부채 기준 근사치)',
    interpretation: 'ROIC > WACC이면 가치 창출 가능성이 높음. ⚠️ 단기부채 미포함으로 실제보다 높게 나올 수 있음.',
    format: 'percent'
  },
  // 효율성
  totalAssetTurnover: {
    name: '총자산회전율',
    definition: '총자산회전율 = Revenue (TTM) / Total Assets',
    interpretation: '높을수록 자산 활용 효율이 좋음. 하락 추세면 자산이 늘었는데 매출이 따라오지 못할 수 있음.',
    format: 'times'
  },
  ppeTurnover: {
    name: '유형자산회전율',
    definition: '유형자산회전율 = Revenue (TTM) / PP&E Net',
    interpretation: '높을수록 설비 효율 우수. 투자(증설) 직후에는 일시적으로 낮아질 수 있음.',
    format: 'times'
  },
  receivablesTurnover: {
    name: '매출채권회전율',
    definition: '매출채권회전율 = Revenue (TTM) / Accounts Receivable',
    interpretation: '낮아지면 회수 지연/신용리스크 가능성. 급락 시 대손/경기 둔화 점검.',
    format: 'times'
  },
  // 안정성
  debtToEquity: {
    name: '부채비율',
    definition: '부채비율 = Total Liabilities / Total Equity',
    interpretation: '높을수록 재무레버리지 위험 증가. 업종 특성 고려 필요(금융/유틸리티 등).',
    format: 'times'
  },
  interestCoverage: {
    name: '이자보상배율',
    definition: '이자보상배율 = EBIT (TTM) / Interest Expense (TTM)',
    interpretation: '높을수록 이자 지급 능력 양호. 1 미만이면 이자도 못 갚는 위험 구간.',
    format: 'times'
  },
  leverageRatio: {
    name: '차입금비율',
    definition: '차입금비율 = Total Debt / Total Assets',
    interpretation: '자산 대비 부채 의존도. 급격한 상승은 재무 안정성 악화 신호.',
    format: 'percent'
  },
  // 현금흐름
  operatingCashFlow: {
    name: '영업현금흐름(CFO)',
    definition: 'Cash from Operations (TTM)',
    interpretation: '플러스가 지속되면 본업 현금창출력 양호. 마이너스 지속 시 현금 소진 위험.',
    format: 'number'
  },
  freeCashFlow: {
    name: '잉여현금흐름(FCF)',
    definition: 'FCF = CFO - Capex (TTM)',
    interpretation: '배당/자사주매입/부채상환 재원. 꾸준히 플러스면 주주환원 여력 양호.',
    format: 'number'
  },
  fcfMargin: {
    name: 'FCF 마진',
    definition: 'FCF / Revenue (TTM)',
    interpretation: '매출 대비 잉여현금 창출 비율. 높을수록 현금 전환력 우수.',
    format: 'percent'
  },
  // 밸류에이션
  per: {
    name: 'PER (주가수익비율)',
    definition: 'PER = Price / EPS (TTM)',
    interpretation: '낮을수록 저평가 가능성. 단, 일시적 이익 급변/사이클에 주의.',
    format: 'times'
  },
  pbr: {
    name: 'PBR (주가순자산비율)',
    definition: 'PBR = Price / BPS (TTM)',
    interpretation: '1 미만이면 자산 대비 저평가 가능성. 단, 자산 질/수익성도 함께 확인.',
    format: 'times'
  },
  earningsYield: {
    name: '이익수익률(Earnings Yield)',
    definition: 'Earnings Yield = EPS / Price',
    interpretation: 'PER의 역수. 채권 수익률과 비교 시 주식 매력도 판단에 활용.',
    format: 'percent'
  },
  dividendYield: {
    name: '시가배당률(Dividend Yield)',
    definition: 'Dividend Yield = DPS / Price',
    interpretation: '배당 투자자에게 중요. 단, 배당 지속가능성(FCF/Payout) 함께 확인.',
    format: 'percent'
  },
  fcfYield: {
    name: 'FCF 수익률(FCF Yield)',
    definition: 'FCF Yield = FCF / Market Cap',
    interpretation: '시가총액 대비 잉여현금흐름. 높을수록 현금 기준 저평가 가능성.',
    format: 'percent'
  },
  evEbitda: {
    name: 'EV/EBITDA',
    definition: 'EV / EBITDA (TTM)',
    interpretation: '낮을수록 저평가 가능성. 자본구조/감가상각 차이 업종 비교에 유용.',
    format: 'times'
  },
  eps: {
    name: 'EPS (주당순이익)',
    definition: 'EPS = Net Income (TTM) / Shares Outstanding',
    interpretation: '주당 순이익. 꾸준히 증가하면 주주가치 성장 신호.',
    format: 'currency'
  },
  bps: {
    name: 'BPS (주당순자산)',
    definition: 'BPS = Common Equity / Shares Outstanding',
    interpretation: '주당 순자산 가치. 장기적으로 성장하면 자본 축적 양호.',
    format: 'currency'
  },
  // 듀폰 분석
  profitMarginDupont: {
    name: '순이익률 (DuPont)',
    definition: 'Net Income / Revenue (TTM)',
    interpretation: 'ROE 분해 시 수익성 기여도. 마진 개선이 ROE 상승에 기여하는지 확인.',
    format: 'percent'
  },
  assetTurnoverDupont: {
    name: '자산회전율 (DuPont)',
    definition: 'Revenue / Total Assets (TTM)',
    interpretation: 'ROE 분해 시 효율성 기여도. 자산 효율 개선이 ROE에 기여하는지 확인.',
    format: 'times'
  },
  equityMultiplier: {
    name: '재무레버리지 (DuPont)',
    definition: 'Total Assets / Common Equity',
    interpretation: 'ROE 분해 시 레버리지 기여도. 부채 증가로 ROE가 높아졌다면 리스크 점검.',
    format: 'times'
  },
  taxBurden: {
    name: '세금부담률',
    definition: 'Net Income / EBT',
    interpretation: '세전이익 대비 순이익 비율. 세금 혜택/부담 변화 체크.',
    format: 'percent'
  },
  interestBurden: {
    name: '이자부담률',
    definition: 'EBT / EBIT',
    interpretation: '영업이익 대비 세전이익 비율. 이자비용 부담 정도 확인.',
    format: 'percent'
  },
  // 고급 지표
  croic: {
    name: 'CROIC (현금ROIC)',
    definition: 'FCF / Invested Capital',
    interpretation: '투하자본 대비 잉여현금흐름. ROIC보다 현금 기준 효율성 파악에 유용.',
    format: 'percent'
  },
  capexRatio: {
    name: 'Capex 비율',
    definition: 'Capex / Revenue (TTM)',
    interpretation: '매출 대비 설비투자 비율. 높으면 성장투자 중, 낮으면 현금 보존.',
    format: 'percent'
  },
  qualityOfEarnings: {
    name: '이익의 질',
    definition: 'CFO / Net Income (TTM)',
    interpretation: '1 이상이면 이익이 현금으로 뒷받침됨. 1 미만이면 회계이익 vs 현금 괴리.',
    format: 'times'
  },
  debtToEbitda: {
    name: 'Debt/EBITDA',
    definition: 'Total Debt / EBITDA (TTM)',
    interpretation: '부채 상환 능력. 3배 이하면 양호, 5배 이상이면 부담 증가.',
    format: 'times'
  },
  intangiblesRatio: {
    name: '무형자산 비율',
    definition: '(Goodwill + Intangibles) / Total Assets',
    interpretation: '높으면 무형자산 의존도 큼. 손상차손 리스크 점검.',
    format: 'percent'
  },
  cashRatio: {
    name: '현금비율',
    definition: 'Cash / Total Assets',
    interpretation: '자산 대비 현금 보유 비율. 너무 낮으면 유동성 위험, 너무 높으면 비효율.',
    format: 'percent'
  },
  roicWaccSpread: {
    name: 'ROIC-WACC 스프레드',
    definition: 'ROIC - WACC (추정)',
    interpretation: '플러스면 가치 창출, 마이너스면 가치 파괴. 지속적 플러스가 핵심.',
    format: 'percent'
  }
};

// ============================================
// 배당 지표 정보 (툴팁 + AI 해석용)
// ============================================
const DIVIDEND_METRIC_INFO = {
  dividendYield: {
    name: '시가배당률 (Dividend Yield)',
    definition: 'DPS (주당배당금) / 현재 주가 × 100',
    interpretation: '높을수록 배당 수익이 좋지만, 너무 높으면 주가 급락이나 배당 삭감 신호일 수 있음. 3~5%가 일반적으로 양호한 수준.',
    thresholds: { green: '3% 이상', yellow: '2~3%', red: '2% 미만 또는 8% 이상 (위험 신호)' },
    format: 'percent'
  },
  dividendSpread: {
    name: '배당 스프레드 (Dividend Spread)',
    definition: '시가배당률 - 국채수익률 (10년물)',
    interpretation: '양수면 배당주가 국채보다 매력적. 음수면 무위험 채권이 더 나은 선택일 수 있음.',
    thresholds: { green: '1% 이상', yellow: '0~1%', red: '음수 (국채가 더 유리)' },
    format: 'percent'
  },
  payoutRatio: {
    name: '배당성향 (Payout Ratio)',
    definition: 'DPS / EPS × 100 (순이익 중 배당으로 지급하는 비율)',
    interpretation: '30~60%가 적정. 너무 낮으면 인색, 너무 높으면 배당 지속성 우려. 100% 초과 시 적자배당.',
    thresholds: { green: '30~60%', yellow: '20~30% 또는 60~80%', red: '20% 미만 또는 80% 초과' },
    format: 'percent'
  },
  dividendCoverage: {
    name: '배당 커버리지 (Dividend Coverage)',
    definition: 'FCF (잉여현금흐름) / 총배당금',
    interpretation: '1.5배 이상이면 현금흐름으로 배당을 충분히 커버. 1배 미만이면 차입이나 자산매각으로 배당 지급.',
    thresholds: { green: '1.5배 이상', yellow: '1.0~1.5배', red: '1.0배 미만' },
    format: 'times'
  },
  ccr: {
    name: '현금전환비율 (Cash Conversion Ratio)',
    definition: '영업현금흐름 / 순이익',
    interpretation: '1배 이상이면 회계이익이 실제 현금으로 뒷받침됨. 1배 미만이면 이익의 질에 의문.',
    thresholds: { green: '1.0배 이상', yellow: '0.7~1.0배', red: '0.7배 미만' },
    format: 'times'
  },
  dividendStreak: {
    name: '배당 연속 증가 (Dividend Streak)',
    definition: 'DPS가 전년 대비 증가한 연속 연수',
    interpretation: '3년 이상 연속 증가하면 배당 정책이 안정적. 배당 귀족주는 25년 이상 연속 증가.',
    thresholds: { green: '3년 이상', yellow: '1~2년', red: '0년 (증가 없음)' },
    format: 'years'
  }
};

// ============================================
// CSV 데이터 → 시트 형식 변환
// ============================================
const transformToSheetFormat = (data) => {
  const sortedData = [...data].sort((a, b) => {
    const periodA = a.Period || '';
    const periodB = b.Period || '';
    return periodA.localeCompare(periodB);
  });
  
  const quarters = sortedData.map(row => convertPeriod(row.Period));
  
  const incomeStmtFields = {
    'Revenue': 'Revenue', 'Operating Income': 'Operating Income',
    'Net Income to Stockholders': 'Net Income to Stockholders',
    'EBT, Incl. Unusual Items': 'EBT, Incl. Unusual Items',
    'Income Tax Expense': 'Income Tax Expense', 'Net Interest Expenses': 'Net Interest Expenses',
    'Basic EPS (Cont. Ops)': 'Basic EPS (Cont. Ops)',
    'Weighted Average Basic Shares Out.': 'Weighted Average Basic Shares Out.',
    'Gross Profit': 'Gross Profit'
  };

  const balanceSheetFields = {
    'Total Assets': 'Total Assets', 'Total Liabilities': 'Total Liabilities',
    'Total Equity': 'Total Equity', 'Common Equity': 'Common Equity',
    'Cash And Equivalents': 'Cash And Equivalents', 'Long-term Debt': 'Long-term Debt',
    'Short-term Borrowings': 'Short-term Borrowings',
    'Property Plant And Equipment, Net': 'Property Plant And Equipment, Net',
    'Goodwill': 'Goodwill', 'Other Intangibles': 'Other Intangibles',
    'Accounts Receivable, Net': 'Accounts Receivable'
  };

  const cashFlowFields = {
    'Cash from Operations': 'Cash from Operations',
    'Capital Expenditures': 'Capital Expenditures',
    'Depreciation & Amortization (CF)': 'Depreciation & Amortization (CF)'
  };

  const buildSheet = (fieldMapping) => {
    const sheet = {};
    Object.entries(fieldMapping).forEach(([csvField, sheetField]) => {
      sheet[sheetField] = {};
      sortedData.forEach((row, idx) => {
        const val = row[csvField];
        sheet[sheetField][quarters[idx]] = (val === undefined || val === '' || val === null) ? null : val;
      });
    });
    return sheet;
  };

  return {
    'income statement': buildSheet(incomeStmtFields),
    'balance sheet': buildSheet(balanceSheetFields),
    'cash flow statement': buildSheet(cashFlowFields),
    _quarters: quarters
  };
};

// ============================================
// 신호등 시스템
// ============================================
const getSignalColor = (value, thresholds, reverse = false) => {
  if (value === null || value === undefined || isNaN(value)) return { color: '#9CA3AF', label: 'N/A', bg: 'rgba(156,163,175,0.2)' };
  
  const { green, yellow } = thresholds;
  if (reverse) {
    if (value <= green) return { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
    if (value <= yellow) return { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
    return { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
  } else {
    if (value >= green) return { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
    if (value >= yellow) return { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
    return { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
  }
};

const SIGNAL_THRESHOLDS = {
  dividendSpread: { green: 0.01, yellow: 0 },
  payoutRatio: { green: 0.6, yellow: 0.8, reverse: true, greenMin: 0.3 },
  dividendCoverage: { green: 1.5, yellow: 1.0 },
  ccr: { green: 1.0, yellow: 0.7 },
  dividendStreak: { green: 3, yellow: 1 }
};

// ============================================
// 모달 컴포넌트
// ============================================
const Modal = ({ isOpen, onClose, title, children, width = '600px' }) => {
  if (!isOpen) return null;
  return (
    <div onClick={onClose} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(0,0,0,0.7)', display: 'flex', alignItems: 'center',
      justifyContent: 'center', zIndex: 1000, padding: '20px'
    }}>
      <div onClick={e => e.stopPropagation()} style={{
        background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
        borderRadius: '16px', padding: '24px', maxWidth: width, width: '100%',
        maxHeight: '85vh', overflowY: 'auto', border: '1px solid rgba(255,255,255,0.2)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '20px' }}>
          <h3 style={{ color: '#e0e0e0', margin: 0, fontSize: '18px' }}>{title}</h3>
          <button onClick={onClose} style={{
            background: 'rgba(239,68,68,0.2)', border: 'none', borderRadius: '8px',
            color: '#ef4444', width: '32px', height: '32px', cursor: 'pointer', fontSize: '16px'
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
};

// ============================================
// 시나리오 프로세스 모달 콘텐츠
// ============================================
const ScenarioProcessContent = () => {
  const { steps } = BANNER_CONTENTS.scenario;
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {steps.map((step, idx) => (
        <div key={idx} style={{
          background: 'rgba(0,0,0,0.2)',
          borderRadius: '12px',
          padding: '20px',
          border: '1px solid rgba(139,92,246,0.2)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '12px' }}>
            <span style={{
              padding: '6px 12px',
              background: 'linear-gradient(135deg, #8B5CF6 0%, #6366F1 100%)',
              borderRadius: '20px',
              color: '#fff',
              fontSize: '12px',
              fontWeight: '700'
            }}>{step.step}</span>
            <h4 style={{ color: '#e0e0e0', margin: 0, fontSize: '15px', fontWeight: '600' }}>{step.title}</h4>
          </div>
          
          <div style={{
            padding: '12px 16px',
            background: 'rgba(139,92,246,0.1)',
            borderLeft: '3px solid #8B5CF6',
            borderRadius: '0 8px 8px 0',
            marginBottom: '16px'
          }}>
            <p style={{ color: '#a78bfa', fontSize: '14px', fontStyle: 'italic', margin: 0 }}>{step.quote}</p>
          </div>
          
          <div style={{ marginBottom: '16px' }}>
            <div style={{ color: '#888', fontSize: '11px', marginBottom: '4px' }}>📋 핵심 과제</div>
            <p style={{ color: '#a0aec0', fontSize: '13px', margin: 0, lineHeight: '1.6' }}>{step.task}</p>
          </div>
          
          {step.keywords && (
            <div>
              <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>🔍 추천 검색 키워드</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {step.keywords.map((cat, catIdx) => (
                  <div key={catIdx} style={{
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.03)',
                    borderRadius: '8px'
                  }}>
                    <div style={{ color: '#60a5fa', fontSize: '12px', fontWeight: '600', marginBottom: '6px' }}>{cat.category}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {cat.items.map((item, itemIdx) => (
                        <span key={itemIdx} style={{
                          padding: '4px 10px',
                          background: 'rgba(59,130,246,0.15)',
                          borderRadius: '4px',
                          color: '#93c5fd',
                          fontSize: '11px'
                        }}>{item}</span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {step.scenarios && (
            <div>
              <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>📊 시나리오 설정 예시</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {step.scenarios.map((sc, scIdx) => (
                  <div key={scIdx} style={{
                    display: 'flex', alignItems: 'center', gap: '10px',
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.03)',
                    borderRadius: '8px'
                  }}>
                    <span style={{ fontSize: '18px' }}>{sc.icon}</span>
                    <div>
                      <div style={{ color: '#e0e0e0', fontSize: '13px', fontWeight: '600' }}>{sc.name}</div>
                      <div style={{ color: '#888', fontSize: '12px' }}>{sc.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          
          {step.example && (
            <div>
              <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>📈 산출 로직 예시 (현재 주가 {step.example.basePrice} 기준)</div>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                      <th style={{ padding: '8px', textAlign: 'left', color: '#888' }}>시나리오</th>
                      <th style={{ padding: '8px', textAlign: 'center', color: '#888' }}>확률</th>
                      <th style={{ padding: '8px', textAlign: 'center', color: '#888' }}>1년 뒤 예상 주가</th>
                      <th style={{ padding: '8px', textAlign: 'center', color: '#888' }}>예상 수익률</th>
                      <th style={{ padding: '8px', textAlign: 'center', color: '#888' }}>기여도</th>
                    </tr>
                  </thead>
                  <tbody>
                    {step.example.table.map((row, rowIdx) => (
                      <tr key={rowIdx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                        <td style={{ padding: '8px', color: '#e0e0e0' }}>{row.scenario}</td>
                        <td style={{ padding: '8px', textAlign: 'center', color: '#60a5fa' }}>{row.weight}</td>
                        <td style={{ padding: '8px', textAlign: 'center', color: '#a0aec0' }}>{row.target}</td>
                        <td style={{ padding: '8px', textAlign: 'center', color: row.return.startsWith('+') ? '#22C55E' : '#EF4444' }}>{row.return}</td>
                        <td style={{ padding: '8px', textAlign: 'center', color: row.contribution.startsWith('+') ? '#22C55E' : '#EF4444' }}>{row.contribution}</td>
                      </tr>
                    ))}
                    <tr style={{ background: 'rgba(139,92,246,0.1)' }}>
                      <td style={{ padding: '8px', color: '#a78bfa', fontWeight: '600' }}>결과</td>
                      <td style={{ padding: '8px', textAlign: 'center', color: '#a78bfa' }}>{step.example.result.totalWeight}</td>
                      <td style={{ padding: '8px', textAlign: 'center', color: '#a78bfa', fontWeight: '600' }} colSpan={2}>최종 기대수익률</td>
                      <td style={{ padding: '8px', textAlign: 'center', color: '#22C55E', fontWeight: '700' }}>{step.example.result.expectedReturn}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p style={{ color: '#888', fontSize: '11px', marginTop: '8px', fontStyle: 'italic' }}>{step.example.note}</p>
            </div>
          )}
          
          {step.actions && (
            <div>
              <div style={{ color: '#888', fontSize: '11px', marginBottom: '8px' }}>🎯 Action Plan</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {step.actions.map((action, actIdx) => (
                  <div key={actIdx} style={{
                    display: 'flex', alignItems: 'flex-start', gap: '10px',
                    padding: '10px 14px',
                    background: 'rgba(255,255,255,0.03)',
                    borderRadius: '8px'
                  }}>
                    <span style={{
                      padding: '3px 8px',
                      background: 'rgba(34,197,94,0.2)',
                      borderRadius: '4px',
                      color: '#22C55E',
                      fontSize: '11px',
                      fontWeight: '600',
                      whiteSpace: 'nowrap'
                    }}>{action.label}</span>
                    <span style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>{action.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
};

// ============================================
// 배너 카드 컴포넌트
// ============================================
const BannerCardsRow = () => {
  const [openModal, setOpenModal] = useState(null);

  const cards = [
    { id: 'cycle', color: '#10b981', icon: '🔄' },
    { id: 'discount', color: '#3b82f6', icon: '📉' },
    { id: 'evidence', color: '#f59e0b', icon: '🔍' },
    { id: 'scenario', color: '#8b5cf6', icon: '🎯' }
  ];

  return (
    <>
      <div style={{
        display: 'flex', gap: '12px', padding: '12px 24px',
        background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.1)', flexWrap: 'wrap'
      }}>
        {cards.map(card => (
          <button key={card.id} onClick={() => setOpenModal(card.id)} style={{
            flex: '1 1 180px', padding: '12px 16px',
            background: `rgba(${card.color === '#10b981' ? '16,185,129' : card.color === '#3b82f6' ? '59,130,246' : card.color === '#f59e0b' ? '245,158,11' : '139,92,246'}, 0.1)`,
            border: `1px solid ${card.color}40`, borderRadius: '10px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.2s ease'
          }}>
            <span style={{ fontSize: '20px' }}>{card.icon}</span>
            <span style={{ color: card.color, fontSize: '12px', fontWeight: '600', textAlign: 'left' }}>
              {BANNER_CONTENTS[card.id].title}
            </span>
          </button>
        ))}
      </div>

      <Modal isOpen={openModal === 'cycle'} onClose={() => setOpenModal(null)} title={BANNER_CONTENTS.cycle.title}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {BANNER_CONTENTS.cycle.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px', background: 'rgba(16, 185, 129, 0.1)',
              borderLeft: '3px solid #10b981', borderRadius: '0 8px 8px 0',
              color: '#a0aec0', fontSize: '14px', lineHeight: '1.6'
            }}>{text}</div>
          ))}
        </div>
      </Modal>

      <Modal isOpen={openModal === 'discount'} onClose={() => setOpenModal(null)} title={BANNER_CONTENTS.discount.title}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {BANNER_CONTENTS.discount.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px', background: 'rgba(59, 130, 246, 0.1)',
              borderLeft: '3px solid #3b82f6', borderRadius: '0 8px 8px 0',
              color: '#a0aec0', fontSize: '14px', lineHeight: '1.6'
            }}>{text}</div>
          ))}
        </div>
      </Modal>

      <Modal isOpen={openModal === 'evidence'} onClose={() => setOpenModal(null)} title={BANNER_CONTENTS.evidence.title}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {BANNER_CONTENTS.evidence.content.map((text, idx) => (
            <div key={idx} style={{
              padding: '12px 16px', background: 'rgba(245, 158, 11, 0.1)',
              borderLeft: '3px solid #f59e0b', borderRadius: '0 8px 8px 0',
              color: '#a0aec0', fontSize: '14px', lineHeight: '1.6'
            }}>{text}</div>
          ))}
          <div style={{ marginTop: '8px' }}>
            <div style={{ color: '#f59e0b', fontSize: '13px', fontWeight: '600', marginBottom: '12px' }}>
              📋 체크리스트
            </div>
            {BANNER_CONTENTS.evidence.checklist.map((item, idx) => (
              <div key={idx} style={{
                display: 'flex', alignItems: 'flex-start', gap: '8px',
                padding: '8px 12px', background: 'rgba(0,0,0,0.2)', borderRadius: '6px', marginBottom: '6px'
              }}>
                <span style={{ color: '#f59e0b' }}>☐</span>
                <span style={{ color: '#a0aec0', fontSize: '13px' }}>{item}</span>
              </div>
            ))}
          </div>
        </div>
      </Modal>

      <Modal isOpen={openModal === 'scenario'} onClose={() => setOpenModal(null)} title={BANNER_CONTENTS.scenario.title} width="800px">
        <ScenarioProcessContent />
      </Modal>
    </>
  );
};

// ============================================
// MetricSignalCard 컴포넌트 (AI 인사이트 포함) - 재무지표용
// ============================================
const MetricSignalCard = ({ 
  metricKey, 
  data, 
  ticker, 
  sector, 
  industry, 
  businessType,
  notes,
  currentPrice,
  priceChange,
  priceChangePercent,
  marketCap,
  currency,
  isImportant 
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [aiInsight, setAiInsight] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const info = METRIC_INFO[metricKey];
  if (!info) return null;

  const chartData = data.map(d => ({
    period: d.period,
    value: d[metricKey]
  })).filter(d => d.value !== null && d.value !== undefined && !isNaN(d.value));

  const latestValue = chartData.length > 0 ? chartData[chartData.length - 1].value : null;
  const values = chartData.map(d => d.value);
  const avg = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : null;
  const min = values.length > 0 ? Math.min(...values) : null;
  const max = values.length > 0 ? Math.max(...values) : null;

  // 신호 계산
  const getMetricSignal = () => {
    if (latestValue === null) return { color: '#9CA3AF', label: 'N/A', bg: 'rgba(156,163,175,0.2)' };
    
    if (info.format === 'percent') {
      if (latestValue > 0.15) return { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
      if (latestValue > 0) return { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
      return { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
    }
    if (info.format === 'times') {
      if (metricKey.includes('Coverage') || metricKey.includes('Turnover')) {
        if (latestValue > 2) return { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
        if (latestValue > 1) return { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
        return { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
      }
      if (metricKey.includes('debt') || metricKey.includes('Debt')) {
        if (latestValue < 1) return { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
        if (latestValue < 2) return { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
        return { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
      }
    }
    return { color: '#60a5fa', label: '보통', bg: 'rgba(59,130,246,0.2)' };
  };

  const signal = getMetricSignal();

  // ticker/metricKey/value 변경 시 상태 초기화
  useEffect(() => {
    setAiInsight(null);
    setError(null);
    setIsExpanded(false);
    setIsLoading(false);
  }, [ticker, metricKey, latestValue]);

  // AI 해석 요청
  const fetchAiInsight = async (force = false) => {
    if (!force && (aiInsight || isLoading)) return;
    if (!ticker) {
      setError('기업을 먼저 선택해주세요.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    if (force) setAiInsight(null);

    try {
      const response = await fetch('/api/insights/metric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker,
          metricKey,
          metricName: info.name,
          value: latestValue,
          format: info.format,
          definition: info.definition,
          interpretation: info.interpretation,
          signal: signal.label,
          sector,
          industry,
          businessType,
          notes,
          currentPrice,
          priceChange,
          priceChangePercent,
          marketCap,
          currency,
          isImportantMetric: isImportant
        })
      });

      const result = await response.json();
      
      if (result.ok) {
        setAiInsight(result.data.interpretation);
      } else {
        setError(result.error || 'AI 해석을 불러오지 못했습니다.');
      }
    } catch (err) {
      setError('네트워크 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  // 아코디언 토글
  const handleToggle = () => {
    const newExpanded = !isExpanded;
    setIsExpanded(newExpanded);
    if (newExpanded && !aiInsight && !isLoading) {
      fetchAiInsight();
    }
  };

  // 중요 지표 스타일
  const importantStyle = isImportant ? {
    border: '2px solid #F59E0B',
    boxShadow: '0 0 12px rgba(245,158,11,0.3)'
  } : {
    border: '1px solid rgba(255,255,255,0.1)'
  };

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px',
      overflow: 'hidden',
      ...importantStyle
    }}>
      {/* 메인 카드 헤더 (클릭 가능) */}
      <div 
        onClick={handleToggle}
        style={{
          padding: '16px',
          cursor: 'pointer',
          transition: 'background 0.2s ease'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isImportant && <span style={{ fontSize: '14px' }}>⭐</span>}
            <h4 style={{ color: '#e0e0e0', fontSize: '14px', margin: 0, fontWeight: '600' }}>{info.name}</h4>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: '600',
              background: signal.bg, color: signal.color
            }}>{signal.label}</span>
            <span style={{ color: '#666', fontSize: '12px', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>▼</span>
          </div>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ color: signal.color, fontSize: '24px', fontWeight: '700', fontFamily: 'monospace' }}>
            {formatValue(latestValue, info.format)}
          </div>
          <div style={{ color: '#666', fontSize: '10px' }}>Latest</div>
        </div>

        {/* 미니 차트 */}
        <div style={{ height: '60px', marginTop: '8px' }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <Line type="monotone" dataKey="value" stroke={signal.color} strokeWidth={1.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* 아코디언 확장 영역 */}
      {isExpanded && (
        <div style={{
          padding: '0 16px 16px 16px',
          borderTop: '1px solid rgba(255,255,255,0.05)'
        }}>
          {/* 상세 차트 */}
          <div style={{ height: '120px', marginTop: '12px', marginBottom: '12px' }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="period" tick={{ fill: '#666', fontSize: 9 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: '#666', fontSize: 9 }} axisLine={false} tickLine={false} tickFormatter={(v) => formatChartLabel(v, info.format)} width={50} />
                <Tooltip
                  contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#e0e0e0', fontSize: '11px' }}
                  formatter={(v) => [formatValue(v, info.format), info.name]}
                />
                <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} dot={{ r: 2, fill: '#3b82f6' }} activeDot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* 통계 */}
          {avg !== null && (
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.05)', marginBottom: '12px' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '2px' }}>Avg</div>
                <div style={{ color: '#60a5fa', fontSize: '12px', fontWeight: '600', fontFamily: 'monospace' }}>{formatValue(avg, info.format)}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '2px' }}>Min</div>
                <div style={{ color: '#ef4444', fontSize: '12px', fontWeight: '600', fontFamily: 'monospace' }}>{formatValue(min, info.format)}</div>
              </div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '2px' }}>Max</div>
                <div style={{ color: '#10b981', fontSize: '12px', fontWeight: '600', fontFamily: 'monospace' }}>{formatValue(max, info.format)}</div>
              </div>
            </div>
          )}

          {/* 지표 정의 */}
          <div style={{ padding: '10px 12px', background: 'rgba(59, 130, 246, 0.1)', borderLeft: '3px solid #3b82f6', borderRadius: '0 8px 8px 0', marginBottom: '12px' }}>
            <div style={{ color: '#60a5fa', fontSize: '10px', fontWeight: '600', marginBottom: '4px' }}>📊 해석 가이드</div>
            <div style={{ color: '#a0aec0', fontSize: '11px', lineHeight: '1.5' }}>{info.interpretation}</div>
          </div>

          {/* AI 해석 섹션 */}
          <div style={{
            padding: '12px',
            background: 'rgba(139, 92, 246, 0.1)',
            borderRadius: '8px',
            borderLeft: '3px solid #8B5CF6'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ color: '#a78bfa', fontSize: '11px', fontWeight: '600' }}>🤖 AI 해석</span>
              {!isLoading && (
                <button
                  onClick={(e) => { e.stopPropagation(); fetchAiInsight(true); }}
                  style={{
                    padding: '2px 8px', background: 'rgba(139,92,246,0.2)', border: 'none',
                    borderRadius: '4px', color: '#a78bfa', fontSize: '10px', cursor: 'pointer'
                  }}
                >
                  🔄 새로고침
                </button>
              )}
            </div>

            {isLoading && (
              <div style={{ color: '#888', fontSize: '12px', textAlign: 'center', padding: '8px' }}>
                ⏳ AI가 분석 중...
              </div>
            )}

            {error && (
              <div style={{ color: '#EF4444', fontSize: '12px', padding: '8px' }}>
                ❌ {error}
              </div>
            )}

            {aiInsight && !isLoading && (
              <div style={{ color: '#e0e0e0', fontSize: '12px', lineHeight: '1.7' }}>
                {aiInsight.split('\n').map((line, idx) => {
                  if (line.startsWith('## ')) {
                    return <h4 key={idx} style={{ color: '#a78bfa', fontSize: '13px', fontWeight: '600', margin: '8px 0 4px 0' }}>{line.replace('## ', '')}</h4>;
                  }
                  if (line.match(/^\d+\.\s+\*\*/)) {
                    const text = line.replace(/\*\*/g, '');
                    return <div key={idx} style={{ color: '#22C55E', fontSize: '12px', fontWeight: '600', margin: '8px 0 4px 0' }}>{text}</div>;
                  }
                  if (line.trim() === '') return <div key={idx} style={{ height: '4px' }} />;
                  const parts = line.split(/(\*\*[^*]+\*\*)/g);
                  return (
                    <p key={idx} style={{ margin: '0 0 4px 0', color: '#a0aec0' }}>
                      {parts.map((part, i) => {
                        if (part.startsWith('**') && part.endsWith('**')) {
                          return <strong key={i} style={{ color: '#e0e0e0' }}>{part.slice(2, -2)}</strong>;
                        }
                        return part;
                      })}
                    </p>
                  );
                })}
              </div>
            )}

            {!aiInsight && !isLoading && !error && (
              <div style={{ color: '#888', fontSize: '12px', textAlign: 'center', padding: '8px' }}>
                카드를 펼치면 AI 분석이 시작됩니다
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// DividendSignalCard 컴포넌트 (AI 인사이트 포함) - 배당지표용
// ============================================
const DividendSignalCard = ({ 
  metricKey, 
  title, 
  value, 
  format, 
  thresholds, 
  reverse, 
  specialCheck,
  ticker,
  sector,
  industry,
  businessType,
  notes,
  currentPrice,
  priceChange,
  priceChangePercent,
  marketCap,
  currency,
  isImportant
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [aiInsight, setAiInsight] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const info = DIVIDEND_METRIC_INFO[metricKey];
  
  // ticker/metricKey/value 변경 시 상태 초기화
  useEffect(() => {
    setAiInsight(null);
    setError(null);
    setIsExpanded(false);
    setIsLoading(false);
  }, [ticker, metricKey, value]);
  
  // 신호 계산
  let signal;
  if (specialCheck === 'payoutRatio') {
    if (value === null || value === undefined || isNaN(value)) {
      signal = { color: '#9CA3AF', label: 'N/A', bg: 'rgba(156,163,175,0.2)' };
    } else if (value < 0.2 || value > 0.8) {
      signal = { color: '#EF4444', label: '위험', bg: 'rgba(239,68,68,0.2)' };
    } else if (value >= 0.3 && value <= 0.6) {
      signal = { color: '#22C55E', label: '양호', bg: 'rgba(34,197,94,0.2)' };
    } else {
      signal = { color: '#EAB308', label: '주의', bg: 'rgba(234,179,8,0.2)' };
    }
  } else {
    signal = getSignalColor(value, thresholds || { green: 0, yellow: 0 }, reverse);
  }

  // AI 해석 요청
  const fetchAiInsight = async (force = false) => {
    if (!force && (aiInsight || isLoading)) return;
    if (!ticker) {
      setError('기업을 먼저 선택해주세요.');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    if (force) setAiInsight(null);

    try {
      const response = await fetch('/api/insights/metric', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ticker,
          metricKey,
          metricName: info?.name || title,
          value,
          format,
          definition: info?.definition || '',
          interpretation: info?.interpretation || '',
          signal: signal.label,
          sector,
          industry,
          businessType,
          notes,
          currentPrice,
          priceChange,
          priceChangePercent,
          marketCap,
          currency,
          isImportantMetric: isImportant
        })
      });

      const result = await response.json();
      
      if (result.ok) {
        setAiInsight(result.data.interpretation);
      } else {
        setError(result.error || 'AI 해석을 불러오지 못했습니다.');
      }
    } catch (err) {
      setError('네트워크 오류가 발생했습니다.');
    } finally {
      setIsLoading(false);
    }
  };

  // 아코디언 토글
  const handleToggle = () => {
    const newExpanded = !isExpanded;
    setIsExpanded(newExpanded);
    if (newExpanded && !aiInsight && !isLoading) {
      fetchAiInsight();
    }
  };

  // 중요 지표 스타일
  const importantStyle = isImportant ? {
    border: '2px solid #F59E0B',
    boxShadow: '0 0 12px rgba(245,158,11,0.3)'
  } : {
    border: `1px solid ${signal.color}30`
  };

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '12px',
      overflow: 'hidden',
      ...importantStyle
    }}>
      {/* 메인 카드 (클릭 가능) */}
      <div 
        onClick={handleToggle}
        style={{
          padding: '16px', cursor: 'pointer',
          transition: 'background 0.2s ease'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {isImportant && <span style={{ fontSize: '14px' }}>⭐</span>}
            <span style={{ color: '#888', fontSize: '12px' }}>{title}</span>
            <span style={{ color: '#666', fontSize: '10px' }}>ⓘ</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              padding: '3px 8px', borderRadius: '12px', fontSize: '10px', fontWeight: '600',
              background: signal.bg, color: signal.color
            }}>{signal.label}</span>
            <span style={{ color: '#666', fontSize: '12px', transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}>▼</span>
          </div>
        </div>
        <div style={{ color: signal.color, fontSize: '24px', fontWeight: '700', fontFamily: 'monospace' }}>
          {formatValue(value, format)}
        </div>
      </div>

      {/* 아코디언 확장 영역 */}
      {isExpanded && (
        <div style={{
          padding: '0 16px 16px 16px',
          borderTop: '1px solid rgba(255,255,255,0.05)'
        }}>
          {/* 지표 정보 */}
          {info && (
            <div style={{ marginTop: '12px' }}>
              <div style={{ marginBottom: '12px' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '4px' }}>📝 정의</div>
                <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>{info.definition}</div>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '4px' }}>📊 해석 가이드</div>
                <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>{info.interpretation}</div>
              </div>
              <div style={{ marginBottom: '12px' }}>
                <div style={{ color: '#888', fontSize: '10px', marginBottom: '4px' }}>🚦 기준값</div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ padding: '2px 8px', background: 'rgba(34,197,94,0.15)', borderRadius: '4px', color: '#22C55E', fontSize: '11px' }}>양호: {info.thresholds.green}</span>
                  <span style={{ padding: '2px 8px', background: 'rgba(234,179,8,0.15)', borderRadius: '4px', color: '#EAB308', fontSize: '11px' }}>주의: {info.thresholds.yellow}</span>
                  <span style={{ padding: '2px 8px', background: 'rgba(239,68,68,0.15)', borderRadius: '4px', color: '#EF4444', fontSize: '11px' }}>위험: {info.thresholds.red}</span>
                </div>
              </div>
            </div>
          )}

          {/* AI 해석 섹션 */}
          <div style={{
            marginTop: '16px', padding: '12px',
            background: 'rgba(139, 92, 246, 0.1)',
            borderRadius: '8px',
            borderLeft: '3px solid #8B5CF6'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
              <span style={{ color: '#a78bfa', fontSize: '11px', fontWeight: '600' }}>🤖 AI 해석</span>
              {!isLoading && (
                <button
                  onClick={(e) => { e.stopPropagation(); fetchAiInsight(true); }}
                  style={{
                    padding: '2px 8px', background: 'rgba(139,92,246,0.2)', border: 'none',
                    borderRadius: '4px', color: '#a78bfa', fontSize: '10px', cursor: 'pointer'
                  }}
                >
                  🔄 새로고침
                </button>
              )}
            </div>

            {isLoading && (
              <div style={{ color: '#888', fontSize: '12px', textAlign: 'center', padding: '8px' }}>
                ⏳ AI가 분석 중...
              </div>
            )}

            {error && (
              <div style={{ color: '#EF4444', fontSize: '12px', padding: '8px' }}>
                ❌ {error}
              </div>
            )}

            {aiInsight && !isLoading && (
              <div style={{ color: '#e0e0e0', fontSize: '12px', lineHeight: '1.7' }}>
                {aiInsight.split('\n').map((line, idx) => {
                  if (line.startsWith('## ')) {
                    return <h4 key={idx} style={{ color: '#a78bfa', fontSize: '13px', fontWeight: '600', margin: '8px 0 4px 0' }}>{line.replace('## ', '')}</h4>;
                  }
                  if (line.match(/^\d+\.\s+\*\*/)) {
                    const text = line.replace(/\*\*/g, '');
                    return <div key={idx} style={{ color: '#22C55E', fontSize: '12px', fontWeight: '600', margin: '8px 0 4px 0' }}>{text}</div>;
                  }
                  if (line.trim() === '') return <div key={idx} style={{ height: '4px' }} />;
                  const parts = line.split(/(\*\*[^*]+\*\*)/g);
                  return (
                    <p key={idx} style={{ margin: '0 0 4px 0', color: '#a0aec0' }}>
                      {parts.map((part, i) => {
                        if (part.startsWith('**') && part.endsWith('**')) {
                          return <strong key={i} style={{ color: '#e0e0e0' }}>{part.slice(2, -2)}</strong>;
                        }
                        return part;
                      })}
                    </p>
                  );
                })}
              </div>
            )}

            {!aiInsight && !isLoading && !error && (
              <div style={{ color: '#888', fontSize: '12px', textAlign: 'center', padding: '8px' }}>
                카드를 펼치면 AI 분석이 시작됩니다
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 듀폰 차트 컴포넌트
// ============================================
const DuPontChart = ({ data }) => {
  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '16px', padding: '20px', marginBottom: '20px', border: '1px solid rgba(255,255,255,0.1)'
    }}>
      <h3 style={{ color: '#e0e0e0', fontSize: '16px', fontWeight: '600', marginBottom: '8px' }}>
        DuPont ROE 분해 (3-Step) - TTM
      </h3>
      <p style={{ color: '#888', fontSize: '12px', marginBottom: '16px' }}>
        ROE = Profit Margin × Asset Turnover × Equity Multiplier
      </p>
      <div style={{ height: '250px' }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 20, right: 30, left: 10, bottom: 50 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
            <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
            <YAxis yAxisId="left" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={(v) => `${(v*100).toFixed(0)}%`} />
            <YAxis yAxisId="right" orientation="right" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} />
            <Legend />
            <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#e0e0e0' }} />
            <Line yAxisId="left" type="monotone" dataKey="profitMarginDupont" name="Profit Margin" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} />
            <Line yAxisId="right" type="monotone" dataKey="assetTurnoverDupont" name="Asset Turnover" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
            <Line yAxisId="right" type="monotone" dataKey="equityMultiplier" name="Equity Multiplier" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div style={{ padding: '12px 16px', background: 'rgba(139, 92, 246, 0.1)', borderLeft: '3px solid #8b5cf6', borderRadius: '0 8px 8px 0', marginTop: '16px' }}>
        <div style={{ color: '#a78bfa', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>🔍 듀폰 분석 해석</div>
        <div style={{ color: '#a0aec0', fontSize: '12px', lineHeight: '1.5' }}>
          ROE가 변동한 원인을 파악합니다. 마진 개선, 자산 효율 증가, 또는 레버리지 상승 중 어떤 요인이 주된 영향인지 분석하여 지속가능성을 판단합니다.
        </div>
      </div>
    </div>
  );
};

// ============================================
// 재무지표 탭 콘텐츠 (확장)
// ============================================
const FinancialMetricsContent = ({ 
  calculatedData, 
  selectedCompany,
  companyMeta,
  priceLive,
  importantMetrics 
}) => {
  const [activeFinTab, setActiveFinTab] = useState('growth');

  const finTabs = [
    { id: 'growth', name: '📈 성장성', icon: '📈' },
    { id: 'profitability', name: '💰 수익성', icon: '💰' },
    { id: 'efficiency', name: '⚡ 효율성', icon: '⚡' },
    { id: 'stability', name: '🛡️ 안정성', icon: '🛡️' },
    { id: 'cashflow', name: '💵 현금흐름', icon: '💵' },
    { id: 'valuation', name: '📊 밸류에이션', icon: '📊' },
    { id: 'dupont', name: '🔍 듀폰분석', icon: '🔍' },
    { id: 'advanced', name: '🎯 고급지표', icon: '🎯' }
  ];

  const metricsByTab = {
    growth: ['revenueGrowth', 'epsGrowth', 'ebitGrowth', 'ebitdaGrowth'],
    profitability: ['grossMargin', 'operatingMargin', 'netProfitMargin', 'ebitdaMargin', 'roe', 'roa', 'roic'],
    efficiency: ['totalAssetTurnover', 'ppeTurnover', 'receivablesTurnover'],
    stability: ['debtToEquity', 'interestCoverage', 'leverageRatio'],
    cashflow: ['operatingCashFlow', 'freeCashFlow', 'fcfMargin'],
    valuation: ['per', 'pbr', 'earningsYield', 'fcfYield', 'evEbitda', 'eps', 'bps'],
    dupont: ['profitMarginDupont', 'assetTurnoverDupont', 'equityMultiplier', 'taxBurden', 'interestBurden'],
    advanced: ['croic', 'capexRatio', 'qualityOfEarnings', 'debtToEbitda', 'intangiblesRatio', 'cashRatio', 'roicWaccSpread']
  };

  const latestData = calculatedData.length > 0 ? calculatedData[calculatedData.length - 1] : null;

  if (calculatedData.length === 0) {
    return (
      <div style={{ textAlign: 'center', padding: '80px', color: '#666' }}>
        <div style={{ fontSize: '56px', marginBottom: '20px' }}>📊</div>
        <div>기업을 선택해주세요</div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      {/* 중요 지표 안내 */}
      {importantMetrics && importantMetrics.length > 0 && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(245,158,11,0.1)',
          borderRadius: '10px',
          border: '1px solid rgba(245,158,11,0.3)',
          marginBottom: '20px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
            <span style={{ fontSize: '16px' }}>⭐</span>
            <span style={{ color: '#F59E0B', fontSize: '13px', fontWeight: '600' }}>
              AI 선정 중요 지표 ({companyMeta?.Sector || '섹터'} / {companyMeta?.Industry || '산업'})
            </span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {importantMetrics.map(m => (
              <span key={m} style={{
                padding: '4px 10px',
                background: 'rgba(245,158,11,0.2)',
                borderRadius: '4px',
                color: '#FCD34D',
                fontSize: '11px'
              }}>
                {METRIC_INFO[m]?.name || m}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 서브 탭 */}
      <div style={{ display: 'flex', gap: '6px', marginBottom: '24px', flexWrap: 'wrap', padding: '4px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px' }}>
        {finTabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveFinTab(tab.id)} style={{
            padding: '10px 16px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '12px', fontWeight: '500',
            background: activeFinTab === tab.id ? 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)' : 'transparent',
            color: activeFinTab === tab.id ? '#fff' : '#888'
          }}>{tab.name}</button>
        ))}
      </div>

      {/* 듀폰 분석 차트 (듀폰 탭일 때만) */}
      {activeFinTab === 'dupont' && <DuPontChart data={calculatedData} />}

      {/* 메트릭 카드 그리드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '16px' }}>
        {metricsByTab[activeFinTab]?.map(metricKey => (
          <MetricSignalCard 
            key={`${selectedCompany}-${metricKey}`}
            metricKey={metricKey} 
            data={calculatedData}
            ticker={selectedCompany}
            sector={companyMeta?.Sector}
            industry={companyMeta?.Industry}
            businessType={companyMeta?.BusinessType}
            notes={companyMeta?.Notes}
            currentPrice={priceLive?.price}
            priceChange={priceLive?.change}
            priceChangePercent={priceLive?.changePercent}
            marketCap={latestData?.marketCap}
            currency={priceLive?.currency || 'USD'}
            isImportant={importantMetrics?.includes(metricKey)}
          />
        ))}
      </div>
    </div>
  );
};

// ============================================
// 배당 투자 지표 탭
// ============================================
const DividendContent = ({ 
  calculatedData, 
  dividendData, 
  quarters, 
  selectedCompany, 
  companyMeta,
  priceLive,
  importantMetrics
}) => {
  const [activeSection, setActiveSection] = useState('summary');
  
  // 배당 데이터 계산
  const dividendDataMerged = calculatedData.map((d, idx) => {
    const period = d.period;
    const divData = dividendData.find(dd => convertPeriod(dd.Period) === period) || {};
    
    const closePrice = d.price || null;
    const dpsQuarterly = parseValue(divData.DPS);
    
    // TTM DPS: 최근 4분기 합산
    const getDpsTTM = () => {
      let sum = 0;
      let count = 0;
      for (let j = 0; j < 4; j++) {
        const targetIdx = idx - j;
        if (targetIdx < 0) break;
        const targetPeriod = calculatedData[targetIdx].period;
        const targetDivData = dividendData.find(dd => convertPeriod(dd.Period) === targetPeriod);
        const qDps = targetDivData ? parseValue(targetDivData.DPS) : null;
        if (qDps !== null) {
          sum += qDps;
          count++;
        }
      }
      return count === 4 ? sum : null;
    };
    const dps = getDpsTTM();
    
    const rawGovtBondYield = parseValue(divData.GovtBondYield);
    const govtBondYield = rawGovtBondYield !== null 
      ? (rawGovtBondYield > 1 ? rawGovtBondYield / 100 : rawGovtBondYield) 
      : 0.045;
    const sharesOutstanding = d.shares || null;
    
    const eps = d.eps;
    const netIncome = d.netIncomeTTM || (eps && sharesOutstanding ? eps * sharesOutstanding : null);
    const operatingCashFlow = d.operatingCashFlow || d.cfoTTM;
    const fcf = d.freeCashFlow || d.fcfTTM;
    
    const dividendYield = closePrice && dps !== null ? dps / closePrice : null;
    const dividendSpread = dividendYield !== null ? dividendYield - govtBondYield : null;
    const payoutRatio = eps && eps > 0 && dps !== null ? dps / eps : null;
    const totalDividend = dps !== null && sharesOutstanding ? dps * sharesOutstanding : null;
    const dividendCoverage = fcf && totalDividend && totalDividend > 0 ? fcf / totalDividend : null;
    const ccr = operatingCashFlow && netIncome && netIncome > 0 ? operatingCashFlow / netIncome : null;
    const bps = d.bps;
    
    return {
      ...d, period, closePrice, dps, dpsQuarterly, govtBondYield, sharesOutstanding,
      dividendYield, dividendSpread, payoutRatio, totalDividend, dividendCoverage, ccr, eps, bps, netIncome, operatingCashFlow, fcf
    };
  });

  const dividendDataWithGrowth = dividendDataMerged.map((d, idx) => {
    const prevData = idx > 0 ? dividendDataMerged[idx - 1] : null;
    const dpsGrowthRate = prevData && prevData.dps && prevData.dps > 0 && d.dps !== null ? (d.dps - prevData.dps) / prevData.dps : null;
    const epsGrowthRate = prevData && prevData.eps && Math.abs(prevData.eps) > 0 && d.eps !== null ? (d.eps - prevData.eps) / Math.abs(prevData.eps) : null;
    const bpsGrowthRate = prevData && prevData.bps && prevData.bps > 0 && d.bps !== null ? (d.bps - prevData.bps) / prevData.bps : null;
    return { ...d, dpsGrowthRate, epsGrowthRate, bpsGrowthRate };
  });

  const calculateDividendStreak = () => {
    let streak = 0;
    for (let i = dividendDataWithGrowth.length - 1; i > 0; i--) {
      const current = dividendDataWithGrowth[i];
      const previous = dividendDataWithGrowth[i - 1];
      if (current.dps && previous.dps && current.dps > previous.dps) streak++;
      else break;
    }
    return streak;
  };

  const dividendStreak = calculateDividendStreak();
  const latestData = dividendDataWithGrowth.length > 0 ? dividendDataWithGrowth[dividendDataWithGrowth.length - 1] : null;

  const sections = [
    { id: 'summary', name: '📊 요약', icon: '📊' },
    { id: 'tier1', name: '🥇 핵심지표', icon: '🥇' },
    { id: 'tier2', name: '🥈 중요지표', icon: '🥈' },
    { id: 'tier3', name: '🥉 참고지표', icon: '🥉' },
    { id: 'data', name: '📋 데이터현황', icon: '📋' }
  ];

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: '6px', marginBottom: '24px', flexWrap: 'wrap', padding: '4px', background: 'rgba(0,0,0,0.2)', borderRadius: '10px' }}>
        {sections.map(s => (
          <button key={s.id} onClick={() => setActiveSection(s.id)} style={{
            padding: '10px 18px', border: 'none', borderRadius: '8px', cursor: 'pointer', fontSize: '13px', fontWeight: '500',
            background: activeSection === s.id ? 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)' : 'transparent',
            color: activeSection === s.id ? '#fff' : '#888'
          }}>{s.name}</button>
        ))}
      </div>

      {/* 요약 대시보드 */}
      {activeSection === 'summary' && latestData && (
        <div>
          <h3 style={{ color: '#e0e0e0', fontSize: '18px', marginBottom: '20px' }}>📊 배당 투자 핵심 지표 요약</h3>
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <DividendSignalCard 
              key={`${selectedCompany}-dividendYield`} 
              metricKey="dividendYield" 
              title="시가배당률" 
              value={latestData.dividendYield} 
              format="percent" 
              thresholds={{ green: 0.03, yellow: 0.02 }} 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('dividendYield')}
            />
            <DividendSignalCard 
              key={`${selectedCompany}-dividendSpread`} 
              metricKey="dividendSpread" 
              title="배당 스프레드" 
              value={latestData.dividendSpread} 
              format="percent" 
              thresholds={SIGNAL_THRESHOLDS.dividendSpread} 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('dividendSpread')}
            />
            <DividendSignalCard 
              key={`${selectedCompany}-payoutRatio`} 
              metricKey="payoutRatio" 
              title="배당성향" 
              value={latestData.payoutRatio} 
              format="percent" 
              thresholds={SIGNAL_THRESHOLDS.payoutRatio} 
              specialCheck="payoutRatio" 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('payoutRatio')}
            />
            <DividendSignalCard 
              key={`${selectedCompany}-dividendCoverage`} 
              metricKey="dividendCoverage" 
              title="배당 커버리지" 
              value={latestData.dividendCoverage} 
              format="times" 
              thresholds={SIGNAL_THRESHOLDS.dividendCoverage} 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('dividendCoverage')}
            />
            <DividendSignalCard 
              key={`${selectedCompany}-ccr`} 
              metricKey="ccr" 
              title="현금전환비율(CCR)" 
              value={latestData.ccr} 
              format="times" 
              thresholds={SIGNAL_THRESHOLDS.ccr} 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('ccr')}
            />
            <DividendSignalCard 
              key={`${selectedCompany}-dividendStreak`} 
              metricKey="dividendStreak" 
              title="배당 연속 증가" 
              value={dividendStreak} 
              format="years" 
              thresholds={SIGNAL_THRESHOLDS.dividendStreak} 
              ticker={selectedCompany} 
              sector={companyMeta?.Sector} 
              industry={companyMeta?.Industry}
              businessType={companyMeta?.BusinessType}
              notes={companyMeta?.Notes}
              currentPrice={priceLive?.price}
              marketCap={latestData?.marketCap}
              currency={priceLive?.currency || 'USD'}
              isImportant={importantMetrics?.includes('dividendStreak')}
            />
          </div>

          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(34,197,94,0.3)', marginBottom: '24px' }}>
            <h4 style={{ color: '#22C55E', fontSize: '15px', marginBottom: '16px' }}>💡 배당 건전성 체크포인트</h4>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '12px' }}>
              {[
                { check: latestData.dividendSpread > 0, label: '배당 스프레드 양수 (국채 대비 매력)', icon: latestData.dividendSpread > 0 ? '✅' : '❌' },
                { check: latestData.payoutRatio && latestData.payoutRatio >= 0.3 && latestData.payoutRatio <= 0.6, label: '배당성향 적정 범위 (30~60%)', icon: latestData.payoutRatio >= 0.3 && latestData.payoutRatio <= 0.6 ? '✅' : '⚠️' },
                { check: latestData.dividendCoverage && latestData.dividendCoverage >= 1.5, label: 'FCF로 배당 충분히 커버 (1.5배 이상)', icon: latestData.dividendCoverage >= 1.5 ? '✅' : '❌' },
                { check: latestData.ccr && latestData.ccr >= 1.0, label: '이익의 질 양호 (CCR ≥ 1.0)', icon: latestData.ccr >= 1.0 ? '✅' : '⚠️' },
                { check: dividendStreak >= 3, label: '배당 3년 이상 연속 증가', icon: dividendStreak >= 3 ? '✅' : '❌' },
                { check: latestData.eps > 0 && latestData.dps && latestData.eps > latestData.dps, label: 'EPS > DPS (적자배당 아님)', icon: latestData.eps > latestData.dps ? '✅' : '❌' }
              ].map((item, idx) => (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
                  <span style={{ fontSize: '16px' }}>{item.icon}</span>
                  <span style={{ color: '#a0aec0', fontSize: '13px' }}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📋 최근 분기별 배당 지표</h4>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
                    <th style={{ padding: '10px', textAlign: 'left', color: '#888' }}>기간</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>주가</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>DPS</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>시가배당률</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>배당성향</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>배당커버리지</th>
                    <th style={{ padding: '10px', textAlign: 'right', color: '#888' }}>CCR</th>
                  </tr>
                </thead>
                <tbody>
                  {dividendDataWithGrowth.slice(-8).reverse().map((d, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '10px', color: '#e0e0e0' }}>{d.period}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#60a5fa', fontFamily: 'monospace' }}>{d.closePrice ? `$${d.closePrice.toFixed(2)}` : '-'}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#22C55E', fontFamily: 'monospace' }}>{d.dpsQuarterly ? `$${d.dpsQuarterly.toFixed(2)}` : '-'}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#3B82F6', fontFamily: 'monospace' }}>{formatValue(d.dividendYield, 'percent')}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#F59E0B', fontFamily: 'monospace' }}>{formatValue(d.payoutRatio, 'percent')}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#8B5CF6', fontFamily: 'monospace' }}>{formatValue(d.dividendCoverage, 'times')}</td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#06B6D4', fontFamily: 'monospace' }}>{formatValue(d.ccr, 'times')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Tier 1: 핵심 지표 */}
      {activeSection === 'tier1' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📈 시가배당률 vs 국채수익률</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(1)}%`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${(v*100).toFixed(2)}%`]} />
                  <Legend />
                  <Bar dataKey="dividendYield" name="시가배당률" fill="#3B82F6" />
                  <Line type="monotone" dataKey="govtBondYield" name="국채수익률" stroke="#9CA3AF" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>💵 DPS 추이 및 성장률</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis yAxisId="left" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend />
                  <Bar yAxisId="left" dataKey="dps" name="DPS ($)" fill="#22C55E" />
                  <Line yAxisId="right" type="monotone" dataKey="dpsGrowthRate" name="DPS 성장률" stroke="#F59E0B" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📊 배당성향 추이</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} domain={[0, 1]} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${(v*100).toFixed(1)}%`]} />
                  <ReferenceLine y={0.3} stroke="#22C55E" strokeDasharray="3 3" label={{ value: '30%', fill: '#22C55E', fontSize: 10 }} />
                  <ReferenceLine y={0.6} stroke="#22C55E" strokeDasharray="3 3" label={{ value: '60%', fill: '#22C55E', fontSize: 10 }} />
                  <ReferenceLine y={0.8} stroke="#EF4444" strokeDasharray="3 3" label={{ value: '80%', fill: '#EF4444', fontSize: 10 }} />
                  <Bar dataKey="payoutRatio" name="배당성향" fill="#8B5CF6" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Tier 2: 중요 지표 */}
      {activeSection === 'tier2' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📊 EPS vs DPS 비교</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`$${v?.toFixed(2)}`]} />
                  <Legend />
                  <Bar dataKey="eps" name="EPS" fill="#8B5CF6" />
                  <Bar dataKey="dps" name="DPS" fill="#22C55E" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📈 ROE 추이</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${(v*100).toFixed(2)}%`]} />
                  <ReferenceLine y={0.1} stroke="#22C55E" strokeDasharray="3 3" label={{ value: '10%', fill: '#22C55E', fontSize: 10 }} />
                  <Area type="monotone" dataKey="roe" name="ROE" fill="rgba(249,115,22,0.2)" stroke="#F97316" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Tier 3: 참고 지표 */}
      {activeSection === 'tier3' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📊 PER / PBR 추이</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${v.toFixed(1)}x`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${v?.toFixed(2)}x`]} />
                  <Legend />
                  <Line type="monotone" dataKey="per" name="PER" stroke="#EC4899" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="pbr" name="PBR" stroke="#D946EF" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* 데이터 현황 */}
      {activeSection === 'data' && (
        <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <h4 style={{ color: '#e0e0e0', fontSize: '16px', marginBottom: '20px' }}>📋 배당 데이터 현황</h4>
          
          <div style={{ marginBottom: '20px', padding: '14px', background: 'rgba(34,197,94,0.1)', borderRadius: '10px' }}>
            <p style={{ color: '#22C55E', fontSize: '13px', margin: 0 }}>
              ✅ <strong>배당 데이터는 Google Sheets의 dividends 탭에서 자동 로드됩니다.</strong>
            </p>
            <p style={{ color: '#888', fontSize: '12px', margin: '8px 0 0 0' }}>
              데이터 수정이 필요한 경우 Google Sheets에서 직접 수정해주세요.
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '12px', textAlign: 'left', color: '#888', fontSize: '12px' }}>기간</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>종가 ($)</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>DPS ($)</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>국채수익률</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>시가배당률</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>데이터 상태</th>
                </tr>
              </thead>
              <tbody>
                {calculatedData.slice(-12).reverse().map((d, idx) => {
                  const divData = dividendData.find(dd => convertPeriod(dd.Period) === d.period) || {};
                  const closePrice = d.price;
                  const dpsQuarterly = parseValue(divData.DPS);
                  const rawGovtBondYield = parseValue(divData.GovtBondYield);
                  const govtBondYield = rawGovtBondYield !== null 
                    ? (rawGovtBondYield > 1 ? rawGovtBondYield / 100 : rawGovtBondYield) 
                    : 0.045;
                  
                  // TTM DPS
                  const baseIdx = calculatedData.length - 1 - idx;
                  let sum = 0;
                  let count = 0;
                  for (let j = 0; j < 4; j++) {
                    const targetIdx = baseIdx - j;
                    if (targetIdx < 0) break;
                    const targetPeriod = calculatedData[targetIdx]?.period;
                    const targetDivData = dividendData.find(dd => convertPeriod(dd.Period) === targetPeriod);
                    const qDps = targetDivData ? parseValue(targetDivData.DPS) : null;
                    if (qDps !== null) {
                      sum += qDps;
                      count++;
                    }
                  }
                  const dps = count === 4 ? sum : null;
                  const divYield = closePrice && dps ? (dps / closePrice * 100).toFixed(2) + '%' : '-';
                  const hasData = closePrice && dpsQuarterly;
                  
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '10px', color: '#e0e0e0', fontSize: '13px' }}>{d.period}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-block', padding: '8px 12px', 
                          background: closePrice ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)',
                          border: closePrice ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.1)', 
                          borderRadius: '6px', color: closePrice ? '#22C55E' : '#666', fontSize: '12px', fontFamily: 'monospace', minWidth: '80px'
                        }}>
                          {closePrice ? `$${closePrice.toFixed(2)}` : '-'}
                        </span>
                      </td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-block', padding: '8px 12px', 
                          background: dps ? 'rgba(59,130,246,0.1)' : 'rgba(255,255,255,0.05)',
                          border: dps ? '1px solid rgba(59,130,246,0.3)' : '1px solid rgba(255,255,255,0.1)', 
                          borderRadius: '6px', color: dps ? '#60a5fa' : '#666', fontSize: '12px', fontFamily: 'monospace', minWidth: '80px'
                        }}>
                          {dpsQuarterly ? `$${dpsQuarterly.toFixed(2)}` : '-'}
                        </span>
                      </td>
                      <td style={{ padding: '8px', textAlign: 'center', color: '#9CA3AF', fontSize: '12px', fontFamily: 'monospace' }}>
                        {(govtBondYield * 100).toFixed(1)}%
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center', color: '#3B82F6', fontSize: '13px', fontFamily: 'monospace' }}>{divYield}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <span style={{
                          padding: '4px 10px',
                          borderRadius: '12px',
                          fontSize: '11px',
                          fontWeight: '600',
                          background: hasData ? 'rgba(34,197,94,0.2)' : 'rgba(239,68,68,0.2)',
                          color: hasData ? '#22C55E' : '#EF4444'
                        }}>
                          {hasData ? '✔ 완료' : '○ 미입력'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!latestData && activeSection !== 'data' && (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>💰</div>
          <div style={{ fontSize: '15px' }}>기업을 선택해주세요.</div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 투자명언 탭
// ============================================
const QuotesContent = () => {
  const [quotes, setQuotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    fetch(`${API_URL}?sheet=quotes`)
      .then(res => res.json())
      .then(data => { setQuotes(Array.isArray(data) ? data : []); setLoading(false); })
      .catch(() => { setQuotes([]); setLoading(false); });
  }, []);

  const authors = ['all', ...new Set(quotes.map(q => q.Author).filter(Boolean))];
  const filtered = filter === 'all' ? quotes : quotes.filter(q => q.Author === filter);

  if (loading) return <div style={{ color: '#888', padding: '60px', textAlign: 'center' }}>⏳ 명언 로딩 중...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px', display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
        <h2 style={{ color: '#e0e0e0', fontSize: '20px', margin: 0 }}>💬 투자 대가들의 어록</h2>
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{
          padding: '10px 14px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '8px', color: '#e0e0e0', fontSize: '13px', marginLeft: 'auto'
        }}>
          <option value="all">전체 ({quotes.length})</option>
          {authors.filter(a => a !== 'all').map(author => <option key={author} value={author}>{author}</option>)}
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filtered.map((q, idx) => (
          <div key={idx} style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '50%', background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px' }}>👤</div>
              <div>
                <div style={{ color: '#e0e0e0', fontSize: '15px', fontWeight: '600' }}>{q.AuthorKr || q.Author}</div>
                {q.AuthorKr && q.Author && <div style={{ color: '#888', fontSize: '12px' }}>{q.Author}</div>}
              </div>
              {q.Category && <span style={{ marginLeft: 'auto', padding: '5px 12px', background: 'rgba(139,92,246,0.15)', borderRadius: '20px', color: '#a78bfa', fontSize: '12px' }}>#{q.Category}</span>}
            </div>
            {q.Quote && <blockquote style={{ fontSize: '15px', fontStyle: 'italic', color: '#a0aec0', lineHeight: '1.7', margin: '0 0 12px 0', paddingLeft: '16px', borderLeft: '3px solid #3b82f6' }}>"{q.Quote}"</blockquote>}
            {q.QuoteKr && <p style={{ fontSize: '15px', color: '#e0e0e0', margin: '0 0 0 16px', lineHeight: '1.7' }}>"{q.QuoteKr}"</p>}
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>📚</div>
          <div style={{ fontSize: '15px' }}>Google Sheets의 Quotes 시트에 명언을 추가해주세요.</div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 기업분석 탭
// ============================================
const AnalysisContent = ({ selectedCompany }) => {
  const [analysis, setAnalysis] = useState({});
  const [loading, setLoading] = useState(true);

  const SECTIONS = [
    { id: 'businessModel', title: '📊 사업 모델' },
    { id: 'moat', title: '🏆 경쟁 우위 (MOAT)' },
    { id: 'risks', title: '⚠️ 주요 리스크' },
    { id: 'checkpoints', title: '🔍 확인 필요 사항' },
    { id: 'thesis', title: '💡 투자 가설' }
  ];

  useEffect(() => {
    if (!selectedCompany) { setLoading(false); return; }
    fetch(`${API_URL}?sheet=analysis`)
      .then(res => res.json())
      .then(data => {
        const companyData = (Array.isArray(data) ? data : []).filter(d => d.Ticker === selectedCompany);
        const obj = {};
        companyData.forEach(d => { obj[d.Section] = d.Content; });
        setAnalysis(obj);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedCompany]);

  if (!selectedCompany) {
    return (
      <div style={{ textAlign: 'center', padding: '80px', color: '#666' }}>
        <div style={{ fontSize: '56px', marginBottom: '20px' }}>🔍</div>
        <div>기업을 선택해주세요</div>
      </div>
    );
  }

  if (loading) return <div style={{ color: '#888', padding: '60px', textAlign: 'center' }}>⏳ 로딩 중...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <h2 style={{ color: '#e0e0e0', fontSize: '20px', marginBottom: '24px' }}>🔍 {selectedCompany} 기업 분석</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {SECTIONS.map(section => (
          <div key={section.id} style={{
            background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '16px', marginBottom: '12px' }}>{section.title}</h3>
            <p style={{ color: '#a0aec0', fontSize: '14px', lineHeight: '1.7', margin: 0, whiteSpace: 'pre-wrap' }}>
              {analysis[section.id] || '데이터를 입력해주세요'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

// ============================================
// 투자일지 탭
// ============================================
const JournalContent = ({ selectedCompany }) => {
  const [journals, setJournals] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`${API_URL}?sheet=journal`)
      .then(res => res.json())
      .then(data => {
        let filtered = Array.isArray(data) ? data : [];
        if (selectedCompany) {
          filtered = filtered.filter(j => j.Ticker === selectedCompany);
        }
        setJournals(filtered.sort((a, b) => new Date(b.Date) - new Date(a.Date)));
        setLoading(false);
      })
      .catch(() => { setJournals([]); setLoading(false); });
  }, [selectedCompany]);

  if (loading) return <div style={{ color: '#888', padding: '60px', textAlign: 'center' }}>⏳ 로딩 중...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <h2 style={{ color: '#e0e0e0', fontSize: '20px', marginBottom: '24px' }}>
        📝 투자 일지 {selectedCompany && `- ${selectedCompany}`}
      </h2>

      {journals.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>📝</div>
          <div style={{ fontSize: '15px' }}>Google Sheets의 Journal 시트에 투자일지를 추가해주세요.</div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {journals.map((j, idx) => (
            <div key={idx} style={{
              background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
              borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ color: '#888', fontSize: '13px' }}>{j.Date}</span>
                  {j.Ticker && <span style={{ padding: '3px 10px', background: 'rgba(59,130,246,0.15)', borderRadius: '12px', color: '#60a5fa', fontSize: '12px' }}>{j.Ticker}</span>}
                </div>
                {j.Action && (
                  <span style={{
                    padding: '4px 12px', borderRadius: '12px', fontSize: '12px', fontWeight: '600',
                    background: j.Action === '매수' ? 'rgba(34,197,94,0.2)' : j.Action === '매도' ? 'rgba(239,68,68,0.2)' : 'rgba(234,179,8,0.2)',
                    color: j.Action === '매수' ? '#22C55E' : j.Action === '매도' ? '#EF4444' : '#EAB308'
                  }}>{j.Action}</span>
                )}
              </div>
              {j.Title && <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '8px' }}>{j.Title}</h4>}
              <p style={{ color: '#a0aec0', fontSize: '14px', lineHeight: '1.7', margin: 0, whiteSpace: 'pre-wrap' }}>{j.Content}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ============================================
// 메인 컴포넌트
// ============================================
export default function FinancialDashboard() {
  const [rawData, setRawData] = useState(null);
  const [calculatedData, setCalculatedData] = useState([]);
  const [quarters, setQuarters] = useState([]);
  const [activeMainTab, setActiveMainTab] = useState('dividend');
  const [allData, setAllData] = useState([]);
  const [pricesData, setPricesData] = useState([]);
  const [dividendsData, setDividendsData] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [prices, setPrices] = useState({});
  const [companyMeta, setCompanyMeta] = useState(null);
  
  // ✅ 추가된 상태 변수들
  const [priceLive, setPriceLive] = useState(null);
  const [importantMetrics, setImportantMetrics] = useState([]);
  const [importantMetricsReasoning, setImportantMetricsReasoning] = useState('');
  const [importantMetricsLoading, setImportantMetricsLoading] = useState(false);

  // ✅ 중요 지표 API 호출 함수
  const fetchImportantMetrics = async (ticker, sector, industry, businessType, notes) => {
    setImportantMetricsLoading(true);
    try {
      const response = await fetch('/api/insights/importance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker, sector, industry, businessType, notes })
      });
      const result = await response.json();
      if (result.ok && result.data) {
        setImportantMetrics(result.data.importantMetrics || []);
        setImportantMetricsReasoning(result.data.reasoning || '');
      } else {
        // 폴백 기본 지표
        setImportantMetrics(['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage']);
        setImportantMetricsReasoning('AI 응답 실패로 기본 지표를 표시합니다.');
      }
    } catch (err) {
      console.error('Important metrics fetch error:', err);
      setImportantMetrics(['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage']);
      setImportantMetricsReasoning('네트워크 오류로 기본 지표를 표시합니다.');
    } finally {
      setImportantMetricsLoading(false);
    }
  };

  // 데이터 로드 (5개 시트)
  useEffect(() => {
    setIsLoading(true);
    
    Promise.all([
      fetch(API_URL).then(res => res.json()),
      fetch(`${API_URL}?sheet=prices`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=dividends`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=company_meta`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=prices_live`).then(res => res.json()).catch(() => [])
    ])
      .then(([financialData, pricesResult, dividendsResult, metaResult, pricesLiveResult]) => {
        setAllData(financialData);
        const companyMap = new Map();
        financialData.forEach(row => {
          if (row.Ticker && row['Company Name']) companyMap.set(row.Ticker, row['Company Name']);
        });
        setCompanies(Array.from(companyMap.entries()).map(([ticker, name]) => ({ ticker, name, label: `${ticker} - ${name}` })));
        setPricesData(Array.isArray(pricesResult) ? pricesResult : []);
        setDividendsData(Array.isArray(dividendsResult) ? dividendsResult : []);
        
        // company_meta 저장
        window._companyMetaData = Array.isArray(metaResult) ? metaResult : [];
        // prices_live 저장
        window._pricesLiveData = Array.isArray(pricesLiveResult) ? pricesLiveResult : [];
        
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  // 기업 선택 시 처리
  const handleCompanySelect = useCallback((ticker) => {
    setSelectedCompany(ticker);
    if (!ticker) { 
      setRawData(null); 
      setCalculatedData([]); 
      setQuarters([]); 
      setPrices({});
      setCompanyMeta(null);
      setPriceLive(null);
      setImportantMetrics([]);
      setImportantMetricsReasoning('');
      return; 
    }
    
    const companyData = allData.filter(row => row.Ticker === ticker);
    if (companyData.length === 0) return;
    const sheets = transformToSheetFormat(companyData);
    setRawData(sheets);
    setQuarters(sheets._quarters || []);
    
    // 과거 주가 로드
    const companyPrices = pricesData.filter(p => p.Ticker === ticker);
    const priceMap = {};
    companyPrices.forEach(p => {
      const convertedPeriod = convertPeriod(p.Period);
      const price = parseFloat(p.ClosePrice);
      if (convertedPeriod && !isNaN(price)) {
        priceMap[convertedPeriod] = price.toString();
      }
    });
    setPrices(priceMap);
    
    // 메타정보 로드
    const metaData = window._companyMetaData || [];
    const meta = metaData.find(m => m.Ticker === ticker);
    setCompanyMeta(meta || null);
    
    // 실시간 주가 로드
    const pricesLiveData = window._pricesLiveData || [];
    const liveData = pricesLiveData.find(p => p.Ticker === ticker);
    if (liveData) {
      setPriceLive({
        price: parseFloat(liveData.Price) || null,
        asOf: liveData.AsOf || null,
        currency: liveData.Currency || 'USD',
        change: parseFloat(liveData.Change) || null,
        changePercent: parseFloat(liveData.ChangePercent) || null
      });
    } else {
      setPriceLive(null);
    }
    
    // 중요 지표 API 호출
    if (meta) {
      fetchImportantMetrics(ticker, meta.Sector, meta.Industry, meta.BusinessType, meta.Notes);
    } else {
      fetchImportantMetrics(ticker, null, null, null, null);
    }
    
  }, [allData, pricesData]);

  // 선택된 기업의 배당 데이터 필터링
  const companyDividendData = dividendsData.filter(d => d.Ticker === selectedCompany);

  // TTM 계산
  useEffect(() => {
    if (!rawData || !rawData._quarters || rawData._quarters.length < 4) return;
    
    const allQuarters = rawData._quarters;
    const incomeStmt = rawData['income statement'] || {};
    const balanceSheet = rawData['balance sheet'] || {};
    const cashflow = rawData['cash flow statement'] || {};

    const result = [];
    for (let i = 3; i < allQuarters.length; i++) {
      const currentQ = allQuarters[i];
      const ttmQ = [allQuarters[i-3], allQuarters[i-2], allQuarters[i-1], allQuarters[i]];
      
      const prevYearIdx = i - 4;
      const hasPrevYear = prevYearIdx >= 3;
      const prevTtmQ = hasPrevYear ? [allQuarters[prevYearIdx-3], allQuarters[prevYearIdx-2], allQuarters[prevYearIdx-1], allQuarters[prevYearIdx]] : null;

      const sumTTM = (sheet, acc) => ttmQ.reduce((s, q) => s + (parseValue(sheet[acc]?.[q]) || 0), 0);
      const sumPrevTTM = (sheet, acc) => prevTtmQ ? prevTtmQ.reduce((s, q) => s + (parseValue(sheet[acc]?.[q]) || 0), 0) : null;
      const getBSValue = (acc) => parseValue(balanceSheet[acc]?.[currentQ]);

      const revenue = sumTTM(incomeStmt, 'Revenue');
      const grossProfit = sumTTM(incomeStmt, 'Gross Profit');
      const ebit = sumTTM(incomeStmt, 'Operating Income');
      const netIncome = sumTTM(incomeStmt, 'Net Income to Stockholders');
      const ebt = sumTTM(incomeStmt, 'EBT, Incl. Unusual Items');
      const taxExpense = sumTTM(incomeStmt, 'Income Tax Expense');
      const netInterestRaw = sumTTM(incomeStmt, 'Net Interest Expenses');
      const interestExpense = (netInterestRaw && netInterestRaw > 0) ? netInterestRaw : null;
      const shares = parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[currentQ]) || null;
      const epsTTM = sumTTM(incomeStmt, 'Basic EPS (Cont. Ops)');
      
      const totalAssets = getBSValue('Total Assets') || null;
      const commonEquity = getBSValue('Common Equity') || null;
      const totalEquity = getBSValue('Total Equity') || null;
      const totalLiabilities = getBSValue('Total Liabilities');
      const longTermDebt = getBSValue('Long-term Debt');
      const shortTermDebt = getBSValue('Short-term Borrowings');
      const totalDebt = (longTermDebt !== null || shortTermDebt !== null)
        ? (longTermDebt || 0) + (shortTermDebt || 0)
        : null;
      const cash = getBSValue('Cash And Equivalents');
      const ppe = getBSValue('Property Plant And Equipment, Net') || 0;
      const goodwill = getBSValue('Goodwill') || 0;
      const intangibles = getBSValue('Other Intangibles') || 0;
      const accountsReceivable = getBSValue('Accounts Receivable') || 0;
      
      const cfo = sumTTM(cashflow, 'Cash from Operations');
      const capex = Math.abs(sumTTM(cashflow, 'Capital Expenditures') || 0);
      const da = sumTTM(cashflow, 'Depreciation & Amortization (CF)');

      const prevRevenue = sumPrevTTM(incomeStmt, 'Revenue');
      const prevEbit = sumPrevTTM(incomeStmt, 'Operating Income');
      const prevNetIncome = sumPrevTTM(incomeStmt, 'Net Income to Stockholders');
      const prevShares = hasPrevYear ? (parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[allQuarters[prevYearIdx]]) || null) : null;
      const prevEbitda = prevEbit !== null ? prevEbit + (sumPrevTTM(cashflow, 'Depreciation & Amortization (CF)') || 0) : null;

      const revenueGrowth = prevRevenue && prevRevenue !== 0 ? (revenue - prevRevenue) / Math.abs(prevRevenue) : null;
      const ebitGrowth = prevEbit && prevEbit !== 0 ? (ebit - prevEbit) / Math.abs(prevEbit) : null;
      const ebitda = ebit + da;
      const ebitdaGrowth = prevEbitda && prevEbitda !== 0 ? (ebitda - prevEbitda) / Math.abs(prevEbitda) : null;

      const price = prices[currentQ] ? parseFloat(prices[currentQ]) : null;
      const eps = shares ? netIncome / shares : null;
      const prevEps = hasPrevYear && prevNetIncome !== null && prevShares ? prevNetIncome / prevShares : null;
      const epsGrowth = eps !== null && prevEps && prevEps !== 0 ? (eps - prevEps) / Math.abs(prevEps) : null;
      const bps = shares && commonEquity ? commonEquity / shares : null;
      const fcf = cfo - capex;
      const marketCap = price && shares ? price * shares : null;
      const ev = (marketCap !== null && totalDebt !== null && cash !== null) 
        ? marketCap + totalDebt - cash 
        : null;
      
      const investedCapital = (totalDebt !== null && commonEquity !== null && cash !== null) 
        ? totalDebt + commonEquity - cash 
        : null;
      const taxRate = ebt > 0 && taxExpense !== null ? Math.abs(taxExpense) / ebt : 0.21;
      const nopat = ebit * (1 - taxRate);
      const roic = investedCapital > 0 ? nopat / investedCapital : null;

      const profitMarginDupont = revenue > 0 ? netIncome / revenue : null;
      const assetTurnoverDupont = totalAssets && totalAssets > 0 ? revenue / totalAssets : null;
      const equityMultiplier = commonEquity && commonEquity > 0 && totalAssets ? totalAssets / commonEquity : null;
      const taxBurden = ebt > 0 ? netIncome / ebt : null;
      const interestBurden = ebit > 0 ? ebt / ebit : null;

      const croic = investedCapital > 0 ? fcf / investedCapital : null;
      const capexRatio = revenue > 0 ? capex / revenue : null;
      const qualityOfEarnings = netIncome > 0 ? cfo / netIncome : null;
      const debtToEbitda = ebitda > 0 && totalDebt !== null ? totalDebt / ebitda : null;
      const intangiblesRatio = totalAssets > 0 ? (goodwill + intangibles) / totalAssets : null;
      const cashRatio = totalAssets > 0 && cash !== null ? cash / totalAssets : null;
      
      const E = commonEquity;
      const D = totalDebt;
      const V = (E !== null && D !== null) ? E + D : null;
      const costOfEquity = 0.10;
      const costOfDebt = 0.05;
      const calculatedWacc = V !== null && V > 0 ? (E / V) * costOfEquity + (D / V) * costOfDebt * (1 - taxRate) : costOfEquity;
      const roicWaccSpread = roic !== null ? roic - calculatedWacc : null;

      const earningsYield = price && eps > 0 ? eps / price : null;
      const fcfYield = marketCap && fcf ? fcf / marketCap : null;
      const evFcf = ev && fcf > 0 ? ev / fcf : null;

      result.push({
        period: currentQ,
        revenue, grossProfit, ebit, netIncome, ebitda, cfo, fcf, da,
        totalAssets, commonEquity, totalLiabilities, totalDebt, cash,
        shares, price, marketCap, ev, eps, bps,
        revenueGrowth, epsGrowth, ebitGrowth, ebitdaGrowth,
        grossMargin: revenue > 0 ? grossProfit / revenue : null,
        operatingMargin: revenue > 0 ? ebit / revenue : null,
        netProfitMargin: revenue > 0 ? netIncome / revenue : null,
        ebitdaMargin: revenue > 0 ? ebitda / revenue : null,
        roe: commonEquity && commonEquity > 0 ? netIncome / commonEquity : null,
        roa: totalAssets && totalAssets > 0 ? netIncome / totalAssets : null,
        roic,
        totalAssetTurnover: totalAssets && totalAssets > 0 ? revenue / totalAssets : null,
        ppeTurnover: ppe > 0 ? revenue / ppe : null,
        receivablesTurnover: accountsReceivable > 0 ? revenue / accountsReceivable : null,
        debtToEquity: totalEquity && totalEquity > 0 && totalLiabilities !== null ? totalLiabilities / totalEquity : null,
        interestCoverage: interestExpense && interestExpense > 0 ? ebit / interestExpense : null,
        leverageRatio: totalAssets && totalAssets > 0 && totalDebt !== null ? totalDebt / totalAssets : null,
        operatingCashFlow: cfo,
        freeCashFlow: fcf,
        fcfMargin: revenue > 0 ? fcf / revenue : null,
        per: price && eps > 0 ? price / eps : null,
        pbr: price && bps > 0 ? price / bps : null,
        evEbitda: ev && ebitda > 0 ? ev / ebitda : null,
        earningsYield,
        dividendYield: null,
        fcfYield,
        evFcf,
        profitMarginDupont,
        assetTurnoverDupont,
        equityMultiplier,
        taxBurden,
        interestBurden,
        croic,
        capexRatio,
        qualityOfEarnings,
        debtToEbitda,
        intangiblesRatio,
        cashRatio,
        roicWaccSpread,
        calculatedWacc,
        netIncomeTTM: netIncome,
        cfoTTM: cfo,
        fcfTTM: fcf
      });
    }
    setCalculatedData(result);
  }, [rawData, prices]);


  const mainTabs = [
    { id: 'dividend', name: '💰 배당투자', icon: '💰' },
    { id: 'financial', name: '📊 재무지표', icon: '📊' },
    { id: 'analysis', name: '🔍 기업분석', icon: '🔍' },
    { id: 'journal', name: '📝 투자일지', icon: '📝' },
    { id: 'quotes', name: '💬 투자명언', icon: '💬' }
  ];

  const loadedPriceCount = Object.keys(prices).length;
  const loadedDividendCount = companyDividendData.length;
  
  // 최신 주가 가져오기 (헤더 표시용)
  const getLatestPrice = () => {
    if (calculatedData.length === 0) return null;
    const latest = calculatedData[calculatedData.length - 1];
    return latest?.price || null;
  };
  
  const latestPrice = getLatestPrice();

  return (
    <div style={{
      width: '100%', minHeight: '100vh', margin: 0, padding: 0,
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
      fontFamily: "'Inter', -apple-system, sans-serif", color: '#e0e0e0'
    }}>
      {/* 헤더 */}
      <header style={{
        padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)',
        background: 'rgba(0,0,0,0.3)', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', flexWrap: 'wrap', gap: '12px'
      }}>
        <div>
          <h1 style={{
            fontSize: '22px', fontWeight: '700', margin: 0,
            background: 'linear-gradient(135deg, #22C55E, #3B82F6, #8B5CF6)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
          }}>Investment Analysis Platform</h1>
          <p style={{ color: '#888', margin: '4px 0 0 0', fontSize: '12px' }}>배당투자 · 재무지표 · 기업분석 · 투자일지</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <select value={selectedCompany} onChange={e => handleCompanySelect(e.target.value)} style={{
            padding: '10px 14px', background: 'rgba(255,255,255,0.05)',
            border: '2px solid rgba(34,197,94,0.3)', borderRadius: '10px',
            color: '#e0e0e0', fontSize: '13px', minWidth: '200px'
          }}>
            <option value="">-- 기업 선택 --</option>
            {companies.map(c => <option key={c.ticker} value={c.ticker}>{c.label}</option>)}
          </select>
          {selectedCompany && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {latestPrice && (
                <span style={{ 
                  padding: '6px 12px', 
                  background: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(59,130,246,0.2))', 
                  borderRadius: '20px', 
                  color: '#22C55E', 
                  fontSize: '13px',
                  fontWeight: '700',
                  fontFamily: 'monospace',
                  border: '1px solid rgba(34,197,94,0.3)'
                }}>
                  💵 ${latestPrice.toFixed(2)}
                </span>
              )}
              {loadedPriceCount > 0 && (
                <span style={{ padding: '6px 12px', background: 'rgba(34,197,94,0.15)', borderRadius: '20px', color: '#22C55E', fontSize: '11px' }}>
                  ✅ 주가 {loadedPriceCount}개
                </span>
              )}
              {loadedDividendCount > 0 && (
                <span style={{ padding: '6px 12px', background: 'rgba(59,130,246,0.15)', borderRadius: '20px', color: '#60a5fa', fontSize: '11px' }}>
                  ✅ 배당 {loadedDividendCount}개
                </span>
              )}
              {importantMetricsLoading && (
                <span style={{ padding: '6px 12px', background: 'rgba(245,158,11,0.15)', borderRadius: '20px', color: '#F59E0B', fontSize: '11px' }}>
                  ⏳ AI 분석 중...
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 배너 카드 */}
      <BannerCardsRow />

      {/* 메인 탭 */}
      <nav style={{
        display: 'flex', gap: '4px', padding: '12px 24px',
        background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.1)',
        overflowX: 'auto'
      }}>
        {mainTabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveMainTab(tab.id)} style={{
            padding: '10px 20px', border: 'none', borderRadius: '8px', cursor: 'pointer',
            fontSize: '13px', fontWeight: '500', whiteSpace: 'nowrap',
            background: activeMainTab === tab.id ? 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)' : 'transparent',
            color: activeMainTab === tab.id ? '#fff' : '#888'
          }}>{tab.name}</button>
        ))}
      </nav>

      {/* 콘텐츠 */}
      <main style={{ padding: '24px', minHeight: 'calc(100vh - 200px)' }}>
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px', color: '#888' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
            <div style={{ fontSize: '16px' }}>데이터를 불러오는 중...</div>
          </div>
        ) : (
          <>
            {activeMainTab === 'dividend' && (
              <DividendContent
                calculatedData={calculatedData}
                dividendData={companyDividendData}
                quarters={quarters}
                selectedCompany={selectedCompany}
                companyMeta={companyMeta}
                priceLive={priceLive}
                importantMetrics={importantMetrics}
              />
            )}

            {activeMainTab === 'financial' && (
              <FinancialMetricsContent 
                calculatedData={calculatedData}
                selectedCompany={selectedCompany}
                companyMeta={companyMeta}
                priceLive={priceLive}
                importantMetrics={importantMetrics}
              />
            )}

            {activeMainTab === 'analysis' && <AnalysisContent selectedCompany={selectedCompany} />}
            {activeMainTab === 'journal' && <JournalContent selectedCompany={selectedCompany} />}
            {activeMainTab === 'quotes' && <QuotesContent />}
          </>
        )}
      </main>
    </div>
  );
}

// ============================================
// 메인 컴포넌트
// ============================================
export default function FinancialDashboard() {
  const [rawData, setRawData] = useState(null);
  const [calculatedData, setCalculatedData] = useState([]);
  const [quarters, setQuarters] = useState([]);
  const [activeMainTab, setActiveMainTab] = useState('dividend');
  const [allData, setAllData] = useState([]);
  const [pricesData, setPricesData] = useState([]);
  const [dividendsData, setDividendsData] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [prices, setPrices] = useState({});
  const [companyMeta, setCompanyMeta] = useState(null);
  
  // ✅ 추가된 상태 변수들
  const [priceLive, setPriceLive] = useState(null);
  const [importantMetrics, setImportantMetrics] = useState([]);
  const [importantMetricsReasoning, setImportantMetricsReasoning] = useState('');
  const [importantMetricsLoading, setImportantMetricsLoading] = useState(false);

  // ✅ 중요 지표 API 호출 함수
  const fetchImportantMetrics = async (ticker, sector, industry, businessType, notes) => {
    setImportantMetricsLoading(true);
    try {
      const response = await fetch('/api/insights/importance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ticker, sector, industry, businessType, notes })
      });
      const result = await response.json();
      if (result.ok && result.data) {
        setImportantMetrics(result.data.importantMetrics || []);
        setImportantMetricsReasoning(result.data.reasoning || '');
      } else {
        // 폴백 기본 지표
        setImportantMetrics(['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage']);
        setImportantMetricsReasoning('AI 응답 실패로 기본 지표를 표시합니다.');
      }
    } catch (err) {
      console.error('Important metrics fetch error:', err);
      setImportantMetrics(['roic', 'fcfMargin', 'roe', 'debtToEquity', 'operatingMargin', 'revenueGrowth', 'dividendCoverage']);
      setImportantMetricsReasoning('네트워크 오류로 기본 지표를 표시합니다.');
    } finally {
      setImportantMetricsLoading(false);
    }
  };

  // 데이터 로드
  useEffect(() => {
    setIsLoading(true);
    
    Promise.all([
      fetch(API_URL).then(res => res.json()),
      fetch(`${API_URL}?sheet=prices`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=dividends`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=company_meta`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=prices_live`).then(res => res.json()).catch(() => [])
    ])
      .then(([financialData, pricesResult, dividendsResult, metaResult, pricesLiveResult]) => {
        setAllData(financialData);
        const companyMap = new Map();
        financialData.forEach(row => {
          if (row.Ticker && row['Company Name']) companyMap.set(row.Ticker, row['Company Name']);
        });
        setCompanies(Array.from(companyMap.entries()).map(([ticker, name]) => ({ ticker, name, label: `${ticker} - ${name}` })));
        setPricesData(Array.isArray(pricesResult) ? pricesResult : []);
        setDividendsData(Array.isArray(dividendsResult) ? dividendsResult : []);
        
        // company_meta 저장
        window._companyMetaData = Array.isArray(metaResult) ? metaResult : [];
        // prices_live 저장
        window._pricesLiveData = Array.isArray(pricesLiveResult) ? pricesLiveResult : [];
        
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  // 기업 선택 시 처리
  const handleCompanySelect = useCallback((ticker) => {
    setSelectedCompany(ticker);
    if (!ticker) { 
      setRawData(null); 
      setCalculatedData([]); 
      setQuarters([]); 
      setPrices({});
      setCompanyMeta(null);
      setPriceLive(null);
      setImportantMetrics([]);
      setImportantMetricsReasoning('');
      return; 
    }
    
    const companyData = allData.filter(row => row.Ticker === ticker);
    if (companyData.length === 0) return;
    const sheets = transformToSheetFormat(companyData);
    setRawData(sheets);
    setQuarters(sheets._quarters || []);
    
    const companyPrices = pricesData.filter(p => p.Ticker === ticker);
    const priceMap = {};
    companyPrices.forEach(p => {
      const convertedPeriod = convertPeriod(p.Period);
      const price = parseFloat(p.ClosePrice);
      if (convertedPeriod && !isNaN(price)) {
        priceMap[convertedPeriod] = price.toString();
      }
    });
    setPrices(priceMap);
    
    // 메타정보 로드
    const metaData = window._companyMetaData || [];
    const meta = metaData.find(m => m.Ticker === ticker);
    setCompanyMeta(meta || null);
    
    // 실시간 주가 로드
    const pricesLiveData = window._pricesLiveData || [];
    const liveData = pricesLiveData.find(p => p.Ticker === ticker);
    if (liveData) {
      setPriceLive({
        price: parseFloat(liveData.Price) || null,
        asOf: liveData.AsOf || null,
        currency: liveData.Currency || 'USD',
        change: null,
        changePercent: null
      });
    } else {
      setPriceLive(null);
    }
    
    // 중요 지표 API 호출
    if (meta) {
      fetchImportantMetrics(ticker, meta.Sector, meta.Industry, meta.BusinessType, meta.Notes);
    } else {
      fetchImportantMetrics(ticker, null, null, null, null);
    }
    
  }, [allData, pricesData]);

  // 선택된 기업의 배당 데이터 필터링
  const companyDividendData = dividendsData.filter(d => d.Ticker === selectedCompany);

  // TTM 계산
  useEffect(() => {
    if (!rawData || !rawData._quarters || rawData._quarters.length < 4) return;
    
    const allQuarters = rawData._quarters;
    const incomeStmt = rawData['income statement'] || {};
    const balanceSheet = rawData['balance sheet'] || {};
    const cashflow = rawData['cash flow statement'] || {};

    const result = [];
    for (let i = 3; i < allQuarters.length; i++) {
      const currentQ = allQuarters[i];
      const ttmQ = [allQuarters[i-3], allQuarters[i-2], allQuarters[i-1], allQuarters[i]];
      
      const prevYearIdx = i - 4;
      const hasPrevYear = prevYearIdx >= 3;
      const prevTtmQ = hasPrevYear ? [allQuarters[prevYearIdx-3], allQuarters[prevYearIdx-2], allQuarters[prevYearIdx-1], allQuarters[prevYearIdx]] : null;

      const sumTTM = (sheet, acc) => ttmQ.reduce((s, q) => s + (parseValue(sheet[acc]?.[q]) || 0), 0);
      const sumPrevTTM = (sheet, acc) => prevTtmQ ? prevTtmQ.reduce((s, q) => s + (parseValue(sheet[acc]?.[q]) || 0), 0) : null;
      const getBSValue = (acc) => parseValue(balanceSheet[acc]?.[currentQ]);

      const revenue = sumTTM(incomeStmt, 'Revenue');
      const grossProfit = sumTTM(incomeStmt, 'Gross Profit');
      const ebit = sumTTM(incomeStmt, 'Operating Income');
      const netIncome = sumTTM(incomeStmt, 'Net Income to Stockholders');
      const ebt = sumTTM(incomeStmt, 'EBT, Incl. Unusual Items');
      const taxExpense = sumTTM(incomeStmt, 'Income Tax Expense');
      const netInterestRaw = sumTTM(incomeStmt, 'Net Interest Expenses');
      const interestExpense = (netInterestRaw && netInterestRaw > 0) ? netInterestRaw : null;
      const shares = parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[currentQ]) || null;
      const epsTTM = sumTTM(incomeStmt, 'Basic EPS (Cont. Ops)');
      
      const totalAssets = getBSValue('Total Assets') || null;
      const commonEquity = getBSValue('Common Equity') || null;
      const totalEquity = getBSValue('Total Equity') || null;
      const totalLiabilities = getBSValue('Total Liabilities');
      const longTermDebt = getBSValue('Long-term Debt');
      const shortTermDebt = getBSValue('Short-term Borrowings');
      const totalDebt = (longTermDebt !== null || shortTermDebt !== null)
        ? (longTermDebt || 0) + (shortTermDebt || 0)
        : null;
      const cash = getBSValue('Cash And Equivalents');
      const ppe = getBSValue('Property Plant And Equipment, Net') || 0;
      const goodwill = getBSValue('Goodwill') || 0;
      const intangibles = getBSValue('Other Intangibles') || 0;
      const accountsReceivable = getBSValue('Accounts Receivable') || 0;
      
      const cfo = sumTTM(cashflow, 'Cash from Operations');
      const capex = Math.abs(sumTTM(cashflow, 'Capital Expenditures') || 0);
      const da = sumTTM(cashflow, 'Depreciation & Amortization (CF)');

      const prevRevenue = sumPrevTTM(incomeStmt, 'Revenue');
      const prevEbit = sumPrevTTM(incomeStmt, 'Operating Income');
      const prevNetIncome = sumPrevTTM(incomeStmt, 'Net Income to Stockholders');
      const prevShares = hasPrevYear ? (parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[allQuarters[prevYearIdx]]) || null) : null;
      const prevEbitda = prevEbit !== null ? prevEbit + (sumPrevTTM(cashflow, 'Depreciation & Amortization (CF)') || 0) : null;

      const revenueGrowth = prevRevenue && prevRevenue !== 0 ? (revenue - prevRevenue) / Math.abs(prevRevenue) : null;
      const ebitGrowth = prevEbit && prevEbit !== 0 ? (ebit - prevEbit) / Math.abs(prevEbit) : null;
      const ebitda = ebit + da;
      const ebitdaGrowth = prevEbitda && prevEbitda !== 0 ? (ebitda - prevEbitda) / Math.abs(prevEbitda) : null;

      const price = prices[currentQ] ? parseFloat(prices[currentQ]) : null;
      const eps = shares ? netIncome / shares : null;
      const prevEps = hasPrevYear && prevNetIncome !== null && prevShares ? prevNetIncome / prevShares : null;
      const epsGrowth = eps !== null && prevEps && prevEps !== 0 ? (eps - prevEps) / Math.abs(prevEps) : null;
      const bps = shares && commonEquity ? commonEquity / shares : null;
      const fcf = cfo - capex;
      const marketCap = price && shares ? price * shares : null;
      const ev = (marketCap !== null && totalDebt !== null && cash !== null) 
        ? marketCap + totalDebt - cash 
        : null;
      
      const investedCapital = (totalDebt !== null && commonEquity !== null && cash !== null) 
        ? totalDebt + commonEquity - cash 
        : null;
      const taxRate = ebt > 0 && taxExpense !== null ? Math.abs(taxExpense) / ebt : 0.21;
      const nopat = ebit * (1 - taxRate);
      const roic = investedCapital > 0 ? nopat / investedCapital : null;

      const profitMarginDupont = revenue > 0 ? netIncome / revenue : null;
      const assetTurnoverDupont = totalAssets && totalAssets > 0 ? revenue / totalAssets : null;
      const equityMultiplier = commonEquity && commonEquity > 0 && totalAssets ? totalAssets / commonEquity : null;
      const taxBurden = ebt > 0 ? netIncome / ebt : null;
      const interestBurden = ebit > 0 ? ebt / ebit : null;

      const croic = investedCapital > 0 ? fcf / investedCapital : null;
      const capexRatio = revenue > 0 ? capex / revenue : null;
      const qualityOfEarnings = netIncome > 0 ? cfo / netIncome : null;
      const debtToEbitda = ebitda > 0 && totalDebt !== null ? totalDebt / ebitda : null;
      const intangiblesRatio = totalAssets > 0 ? (goodwill + intangibles) / totalAssets : null;
      const cashRatio = totalAssets > 0 && cash !== null ? cash / totalAssets : null;
      
      const E = commonEquity;
      const D = totalDebt;
      const V = (E !== null && D !== null) ? E + D : null;
      const costOfEquity = 0.10;
      const costOfDebt = 0.05;
      const calculatedWacc = V !== null && V > 0 ? (E / V) * costOfEquity + (D / V) * costOfDebt * (1 - taxRate) : costOfEquity;
      const roicWaccSpread = roic !== null ? roic - calculatedWacc : null;

      const earningsYield = price && eps > 0 ? eps / price : null;
      const fcfYield = marketCap && fcf ? fcf / marketCap : null;
      const evFcf = ev && fcf > 0 ? ev / fcf : null;

      result.push({
        period: currentQ,
        revenue, grossProfit, ebit, netIncome, ebitda, cfo, fcf, da,
        totalAssets, commonEquity, totalLiabilities, totalDebt, cash,
        shares, price, marketCap, ev, eps, bps,
        revenueGrowth, epsGrowth, ebitGrowth, ebitdaGrowth,
        grossMargin: revenue > 0 ? grossProfit / revenue : null,
        operatingMargin: revenue > 0 ? ebit / revenue : null,
        netProfitMargin: revenue > 0 ? netIncome / revenue : null,
        ebitdaMargin: revenue > 0 ? ebitda / revenue : null,
        roe: commonEquity && commonEquity > 0 ? netIncome / commonEquity : null,
        roa: totalAssets && totalAssets > 0 ? netIncome / totalAssets : null,
        roic,
        totalAssetTurnover: totalAssets && totalAssets > 0 ? revenue / totalAssets : null,
        ppeTurnover: ppe > 0 ? revenue / ppe : null,
        receivablesTurnover: accountsReceivable > 0 ? revenue / accountsReceivable : null,
        debtToEquity: totalEquity && totalEquity > 0 && totalLiabilities !== null ? totalLiabilities / totalEquity : null,
        interestCoverage: interestExpense && interestExpense > 0 ? ebit / interestExpense : null,
        leverageRatio: totalAssets && totalAssets > 0 && totalDebt !== null ? totalDebt / totalAssets : null,
        operatingCashFlow: cfo,
        freeCashFlow: fcf,
        fcfMargin: revenue > 0 ? fcf / revenue : null,
        per: price && eps > 0 ? price / eps : null,
        pbr: price && bps > 0 ? price / bps : null,
        evEbitda: ev && ebitda > 0 ? ev / ebitda : null,
        earningsYield,
        dividendYield: null,
        fcfYield,
        evFcf,
        profitMarginDupont,
        assetTurnoverDupont,
        equityMultiplier,
        taxBurden,
        interestBurden,
        croic,
        capexRatio,
        qualityOfEarnings,
        debtToEbitda,
        intangiblesRatio,
        cashRatio,
        roicWaccSpread,
        calculatedWacc,
        netIncomeTTM: netIncome,
        cfoTTM: cfo,
        fcfTTM: fcf
      });
    }
    setCalculatedData(result);
  }, [rawData, prices]);

  const mainTabs = [
    { id: 'dividend', name: '💰 배당투자', icon: '💰' },
    { id: 'financial', name: '📊 재무지표', icon: '📊' },
    { id: 'analysis', name: '🔍 기업분석', icon: '🔍' },
    { id: 'journal', name: '📝 투자일지', icon: '📝' },
    { id: 'quotes', name: '💬 투자명언', icon: '💬' }
  ];

  const loadedPriceCount = Object.keys(prices).length;
  const loadedDividendCount = companyDividendData.length;
  
  // 최신 주가 가져오기
  const getLatestPrice = () => {
    if (calculatedData.length === 0) return null;
    const latest = calculatedData[calculatedData.length - 1];
    return latest?.price || null;
  };
  
  const latestPrice = getLatestPrice();

  return (
    <div style={{
      width: '100%', minHeight: '100vh', margin: 0, padding: 0,
      background: 'linear-gradient(135deg, #0f0f1a 0%, #1a1a2e 50%, #16213e 100%)',
      fontFamily: "'Inter', -apple-system, sans-serif", color: '#e0e0e0'
    }}>
      {/* 헤더 */}
      <header style={{
        padding: '16px 24px', borderBottom: '1px solid rgba(255,255,255,0.1)',
        background: 'rgba(0,0,0,0.3)', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', flexWrap: 'wrap', gap: '12px'
      }}>
        <div>
          <h1 style={{
            fontSize: '22px', fontWeight: '700', margin: 0,
            background: 'linear-gradient(135deg, #22C55E, #3B82F6, #8B5CF6)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
          }}>Investment Analysis Platform</h1>
          <p style={{ color: '#888', margin: '4px 0 0 0', fontSize: '12px' }}>배당투자 · 재무지표 · 기업분석 · 투자일지</p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
          <select value={selectedCompany} onChange={e => handleCompanySelect(e.target.value)} style={{
            padding: '10px 14px', background: 'rgba(255,255,255,0.05)',
            border: '2px solid rgba(34,197,94,0.3)', borderRadius: '10px',
            color: '#e0e0e0', fontSize: '13px', minWidth: '200px'
          }}>
            <option value="">-- 기업 선택 --</option>
            {companies.map(c => <option key={c.ticker} value={c.ticker}>{c.label}</option>)}
          </select>
          {selectedCompany && (
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              {latestPrice && (
                <span style={{ 
                  padding: '6px 12px', 
                  background: 'linear-gradient(135deg, rgba(34,197,94,0.2), rgba(59,130,246,0.2))', 
                  borderRadius: '20px', 
                  color: '#22C55E', 
                  fontSize: '13px',
                  fontWeight: '700',
                  fontFamily: 'monospace',
                  border: '1px solid rgba(34,197,94,0.3)'
                }}>
                  💵 ${latestPrice.toFixed(2)}
                </span>
              )}
              {loadedPriceCount > 0 && (
                <span style={{ padding: '6px 12px', background: 'rgba(34,197,94,0.15)', borderRadius: '20px', color: '#22C55E', fontSize: '11px' }}>
                  ✅ 주가 {loadedPriceCount}개
                </span>
              )}
              {loadedDividendCount > 0 && (
                <span style={{ padding: '6px 12px', background: 'rgba(59,130,246,0.15)', borderRadius: '20px', color: '#60a5fa', fontSize: '11px' }}>
                  ✅ 배당 {loadedDividendCount}개
                </span>
              )}
              {importantMetricsLoading && (
                <span style={{ padding: '6px 12px', background: 'rgba(245,158,11,0.15)', borderRadius: '20px', color: '#F59E0B', fontSize: '11px' }}>
                  ⏳ AI 분석 중...
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 배너 카드 */}
      <BannerCardsRow />

      {/* 메인 탭 */}
      <nav style={{
        display: 'flex', gap: '4px', padding: '12px 24px',
        background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.1)',
        overflowX: 'auto'
      }}>
        {mainTabs.map(tab => (
          <button key={tab.id} onClick={() => setActiveMainTab(tab.id)} style={{
            padding: '10px 20px', border: 'none', borderRadius: '8px', cursor: 'pointer',
            fontSize: '13px', fontWeight: '500', whiteSpace: 'nowrap',
            background: activeMainTab === tab.id ? 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)' : 'transparent',
            color: activeMainTab === tab.id ? '#fff' : '#888'
          }}>{tab.name}</button>
        ))}
      </nav>

      {/* 콘텐츠 */}
      <main style={{ padding: '24px', minHeight: 'calc(100vh - 200px)' }}>
        {isLoading ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '80px', color: '#888' }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
            <div style={{ fontSize: '16px' }}>데이터를 불러오는 중...</div>
          </div>
        ) : (
          <>
            {activeMainTab === 'dividend' && (
              <DividendContent
                calculatedData={calculatedData}
                dividendData={companyDividendData}
                quarters={quarters}
                selectedCompany={selectedCompany}
                companyMeta={companyMeta}
                priceLive={priceLive}
                importantMetrics={importantMetrics}
              />
            )}

            {activeMainTab === 'financial' && (
              <FinancialMetricsContent 
                calculatedData={calculatedData}
                selectedCompany={selectedCompany}
                companyMeta={companyMeta}
                priceLive={priceLive}
                importantMetrics={importantMetrics}
              />
            )}

            {activeMainTab === 'analysis' && <AnalysisContent selectedCompany={selectedCompany} />}
            {activeMainTab === 'journal' && <JournalContent selectedCompany={selectedCompany} />}
            {activeMainTab === 'quotes' && <QuotesContent />}
          </>
        )}
      </main>
    </div>
  );
}
