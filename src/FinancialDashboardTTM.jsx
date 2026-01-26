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
  if (val === null || val === undefined || val === '-' || val === 'NM' || val === '') return null;
  const num = parseFloat(val);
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
    definition: 'ROIC = NOPAT (TTM) / Invested Capital',
    interpretation: 'ROIC > WACC이면 가치 창출 가능성이 높음. 장기적으로 유지/상승하면 경쟁우위 가능성.',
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
    definition: '이자보상배율 = EBIT (TTM) / Net Interest Expenses (TTM)',
    interpretation: '1 미만이면 이자 상환 부담이 큼. 3~5 이상이면 상대적으로 안정적.',
    format: 'times'
  },
  leverageRatio: {
    name: '레버리지 비율',
    definition: '레버리지 비율 = Total Debt / Total Assets',
    interpretation: '높을수록 부채 의존도가 높음. 금리 상승기에 취약할 수 있음.',
    format: 'percent'
  },
  // 현금흐름
  operatingCashFlow: {
    name: '영업현금흐름(CFO TTM)',
    definition: '영업현금흐름 - 최근 4분기 합산',
    interpretation: '플러스이며 증가하면 현금창출력이 안정적. 순이익과 괴리 크면 이익 질 점검.',
    format: 'number'
  },
  freeCashFlow: {
    name: '잉여현금흐름(FCF TTM)',
    definition: 'FCF = CFO - Capex (최근 4분기 합산)',
    interpretation: '장기적으로 플러스면 배당/자사주/부채상환 여력. 마이너스 반복이면 성장투자/현금 압박 확인.',
    format: 'number'
  },
  fcfMargin: {
    name: 'FCF 마진',
    definition: 'FCF 마진 = FCF (TTM) / Revenue (TTM)',
    interpretation: '높고 안정적이면 강한 현금창출 구조. 마진 하락 시 Capex 증가/운전자본 악화 가능.',
    format: 'percent'
  },
  // 밸류에이션
  eps: {
    name: '주당순이익(EPS TTM)',
    definition: 'EPS = Net Income (TTM) / Shares',
    interpretation: '장기 성장 여부가 중요. 일회성 이익/손실 발생 시 보정 필요.',
    format: 'currency'
  },
  bps: {
    name: '주당순자산(BPS)',
    definition: 'BPS = Common Equity / Shares',
    interpretation: '장부가치 기준의 기업 자본 규모. 자산주/금융업 비교에 유용.',
    format: 'currency'
  },
  per: {
    name: '주가수익비율(PER)',
    definition: 'PER = Price / EPS (TTM)',
    interpretation: '⚠️ 금리 상승 구간에서는 낮은 PER도 비쌀 수 있음. 적자/이익 급감 시 왜곡(NM/음수) 가능.',
    format: 'times'
  },
  pbr: {
    name: '주가순자산비율(PBR)',
    definition: 'PBR = Price / BPS',
    interpretation: '1 미만이면 저평가 가능성 있으나, 자산의 질/수익성(ROE) 확인 필수.',
    format: 'times'
  },
  earningsYield: {
    name: '이익수익률(E/P)',
    definition: 'E/P = EPS (TTM) / Price = 1 / PER',
    interpretation: '💡 Buffett "Equity Bond" 관점: E/P가 국채수익률보다 충분히 높으면 상대적으로 매력적.',
    format: 'percent'
  },
  dividendYield: {
    name: '배당수익률',
    definition: '배당수익률 = Annual DPS / Price',
    interpretation: '💡 현금으로 회수하는 수익률이며 금리와 비교가 직관적.',
    format: 'percent'
  },
  fcfYield: {
    name: 'FCF 수익률',
    definition: 'FCF Yield = FCF (TTM) / Market Cap',
    interpretation: '💡 회계이익 대신 "현금"으로 회사가 싼지/비싼지 판단.',
    format: 'percent'
  },
  evEbitda: {
    name: 'EV/EBITDA',
    definition: '기업가치 대비 EBITDA 배수 (TTM)',
    interpretation: '업종 비교에 유용. 낮으면 저평가 가능성, 높으면 성장 기대 반영 가능.',
    format: 'times'
  },
  // 듀퐁
  profitMarginDupont: {
    name: '순이익률-듀퐁',
    definition: '순이익률 = Net Income / Revenue (TTM)',
    interpretation: 'ROE 분해 요소: 마진이 개선되면 수익성 기여도 상승.',
    format: 'percent'
  },
  assetTurnoverDupont: {
    name: '자산회전율-듀퐁',
    definition: '자산회전율 = Revenue (TTM) / Total Assets',
    interpretation: 'ROE 분해 요소: 회전율 개선은 자산 효율 기여도 상승.',
    format: 'times'
  },
  equityMultiplier: {
    name: '레버리지-듀퐁',
    definition: '레버리지 = Total Assets / Common Equity',
    interpretation: 'ROE 분해 요소: 레버리지 증가는 위험과 함께 ROE 상승 가능.',
    format: 'times'
  },
  taxBurden: {
    name: '세금부담',
    definition: '세금 부담 비율 = Net Income / EBT (TTM)',
    interpretation: '하락하면 세금 비용/과세 환경 변화 영향 가능.',
    format: 'percent'
  },
  interestBurden: {
    name: '이자부담',
    definition: '이자 부담 비율 = EBT / EBIT (TTM)',
    interpretation: '하락하면 금융비용 부담 증가. 부채/금리 상승 영향 가능.',
    format: 'percent'
  },
  // 고급 지표
  croic: {
    name: '현금흐름 ROIC(CROIC)',
    definition: 'CROIC = FCF (TTM) / Invested Capital',
    interpretation: '회계이익보다 "진짜 현금창출" 관점. 높고 안정적이면 매우 우수.',
    format: 'percent'
  },
  capexRatio: {
    name: '매출대비 설비투자',
    definition: 'Capex Ratio = Capex (TTM) / Revenue (TTM)',
    interpretation: '높으면 자본집약적 구조 가능. 유지보수/성장투자 구분이 중요.',
    format: 'percent'
  },
  qualityOfEarnings: {
    name: '이익의 질',
    definition: '이익의 질 = CFO (TTM) / Net Income (TTM)',
    interpretation: '1 이상이면 현금흐름이 이익을 잘 지지. 1 미만이면 매출채권/재고/회계 추정치 점검 필요.',
    format: 'times'
  },
  debtToEbitda: {
    name: '부채/EBITDA',
    definition: '부채 상환 부담 지표 = Total Debt / EBITDA (TTM)',
    interpretation: '3 이상이면 부담이 커질 수 있음(업종별 상이). 상승 추세면 위험 증가.',
    format: 'times'
  },
  intangiblesRatio: {
    name: '무형자산비중',
    definition: '무형자산 비중 = (Goodwill + Other Intangibles) / Total Assets',
    interpretation: '지나치게 높으면 자산의 질/손상차손 리스크 증가. M&A 잦은 기업에서 주의.',
    format: 'percent'
  },
  cashRatio: {
    name: '현금비중',
    definition: '현금 비중 = Cash / Total Assets',
    interpretation: '높으면 방어력/유연성. 너무 높으면 성장투자 기회 부족/자본 비효율 가능.',
    format: 'percent'
  },
  roicWaccSpread: {
    name: 'ROIC-WACC 스프레드',
    definition: '자본비용 대비 초과수익 = ROIC - WACC',
    interpretation: '양수+확대=가치창출. 음수=가치파괴 가능. 장기 경쟁력 판단의 핵심.',
    format: 'percent'
  }
};

// ============================================
// Google Sheets 데이터 변환
// ============================================
const transformToSheetFormat = (companyData) => {
  const sortedData = [...companyData].sort((a, b) => {
    const [yearA, qA] = a.Period.split('-');
    const [yearB, qB] = b.Period.split('-');
    if (yearA !== yearB) return parseInt(yearA) - parseInt(yearB);
    return parseInt(qA) - parseInt(qB);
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
        sheet[sheetField][quarters[idx]] = row[csvField] || null;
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
// 배너 카드 컴포넌트 (복구)
// ============================================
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
        display: 'flex', gap: '12px', padding: '12px 24px',
        background: 'rgba(0,0,0,0.2)', borderBottom: '1px solid rgba(255,255,255,0.1)', flexWrap: 'wrap'
      }}>
        {cards.map(card => (
          <button key={card.id} onClick={() => setOpenModal(card.id)} style={{
            flex: '1 1 200px', padding: '12px 16px',
            background: `rgba(${card.color === '#10b981' ? '16,185,129' : card.color === '#3b82f6' ? '59,130,246' : '245,158,11'}, 0.1)`,
            border: `1px solid ${card.color}40`, borderRadius: '10px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: '10px', transition: 'all 0.2s ease'
          }}>
            <span style={{ fontSize: '20px' }}>{card.icon}</span>
            <span style={{ color: card.color, fontSize: '13px', fontWeight: '600' }}>
              {BANNER_CONTENTS[card.id].title}
            </span>
          </button>
        ))}
      </div>

      {/* Cycle Modal */}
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

      {/* Discount Modal */}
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

      {/* Evidence Modal */}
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
    </>
  );
};

// ============================================
// 신호등 카드 컴포넌트
// ============================================
const SignalCard = ({ title, value, format, thresholds, reverse, tooltip, specialCheck }) => {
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
    signal = getSignalColor(value, thresholds, reverse);
  }

  return (
    <div style={{
      background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
      borderRadius: '12px', padding: '16px', border: `2px solid ${signal.color}40`,
      position: 'relative'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
        <span style={{ color: '#888', fontSize: '12px' }}>{title}</span>
        <span style={{
          padding: '3px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: '600',
          background: signal.bg, color: signal.color
        }}>{signal.label}</span>
      </div>
      <div style={{ color: signal.color, fontSize: '24px', fontWeight: '700', fontFamily: 'monospace' }}>
        {formatValue(value, format)}
      </div>
      {tooltip && <div style={{ color: '#666', fontSize: '10px', marginTop: '6px' }}>{tooltip}</div>}
    </div>
  );
};

// ============================================
// 메트릭 카드 컴포넌트 (차트 + 해석 가이드)
// ============================================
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
      borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
        <div>
          <h3 style={{ color: '#e0e0e0', fontSize: '14px', fontWeight: '600', margin: 0 }}>{info.name}</h3>
          <p style={{ color: '#666', fontSize: '11px', margin: '4px 0 0 0' }}>{info.definition}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ 
            fontSize: '20px', fontWeight: '700', 
            color: latestValue !== null && latestValue >= 0 ? '#10b981' : '#ef4444',
            fontFamily: 'monospace'
          }}>
            {formatValue(latestValue, info.format)}
          </div>
          <div style={{ color: '#666', fontSize: '10px' }}>Latest TTM</div>
        </div>
      </div>

      <div style={{ height: '120px', marginBottom: '12px' }}>
        {validData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
              <defs>
                <linearGradient id={`gradient-${metricKey}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColor} stopOpacity={0.3}/>
                  <stop offset="100%" stopColor={chartColor} stopOpacity={0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
              <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 8 }} angle={-45} textAnchor="end" height={40} />
              <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 9 }} tickFormatter={(v) => formatChartLabel(v, info.format)} width={50} />
              <Tooltip 
                contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#e0e0e0' }}
                formatter={(value) => [formatValue(value, info.format), info.name]}
              />
              <Area type="monotone" dataKey={metricKey} fill={`url(#gradient-${metricKey})`} stroke="none" />
              <Line type="monotone" dataKey={metricKey} stroke={chartColor} strokeWidth={2} dot={{ fill: chartColor, strokeWidth: 0, r: 2 }} connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontSize: '12px' }}>데이터 없음</div>
        )}
      </div>

      {validData.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', marginBottom: '12px', padding: '10px', background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ color: '#888', fontSize: '10px', marginBottom: '2px' }}>Avg</div>
            <div style={{ color: '#e0e0e0', fontSize: '12px', fontWeight: '600', fontFamily: 'monospace' }}>{formatValue(avg, info.format)}</div>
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

      <div style={{ padding: '10px 12px', background: 'rgba(59, 130, 246, 0.1)', borderLeft: '3px solid #3b82f6', borderRadius: '0 8px 8px 0' }}>
        <div style={{ color: '#60a5fa', fontSize: '10px', fontWeight: '600', marginBottom: '4px' }}>📊 해석 가이드</div>
        <div style={{ color: '#a0aec0', fontSize: '11px', lineHeight: '1.5' }}>{info.interpretation}</div>
      </div>
    </div>
  );
};

// ============================================
// 듀퐁 차트 컴포넌트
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
        <div style={{ color: '#a78bfa', fontSize: '11px', fontWeight: '600', marginBottom: '4px' }}>🔍 듀퐁 분석 해석</div>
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
const FinancialMetricsContent = ({ calculatedData }) => {
  const [activeFinTab, setActiveFinTab] = useState('growth');

  const finTabs = [
    { id: 'growth', name: '📈 성장성', icon: '📈' },
    { id: 'profitability', name: '💰 수익성', icon: '💰' },
    { id: 'efficiency', name: '⚡ 효율성', icon: '⚡' },
    { id: 'stability', name: '🛡️ 안정성', icon: '🛡️' },
    { id: 'cashflow', name: '💵 현금흐름', icon: '💵' },
    { id: 'valuation', name: '📊 밸류에이션', icon: '📊' },
    { id: 'dupont', name: '🔍 듀퐁분석', icon: '🔍' },
    { id: 'advanced', name: '🎯 고급지표', icon: '🎯' }
  ];

  const metricsByTab = {
    growth: ['revenueGrowth', 'epsGrowth', 'ebitGrowth', 'ebitdaGrowth'],
    profitability: ['grossMargin', 'operatingMargin', 'netProfitMargin', 'ebitdaMargin', 'roe', 'roa', 'roic'],
    efficiency: ['totalAssetTurnover', 'ppeTurnover', 'receivablesTurnover'],
    stability: ['debtToEquity', 'interestCoverage', 'leverageRatio'],
    cashflow: ['operatingCashFlow', 'freeCashFlow', 'fcfMargin'],
    valuation: ['per', 'pbr', 'earningsYield', 'dividendYield', 'fcfYield', 'evEbitda', 'eps', 'bps'],
    dupont: ['profitMarginDupont', 'assetTurnoverDupont', 'equityMultiplier', 'taxBurden', 'interestBurden'],
    advanced: ['croic', 'capexRatio', 'qualityOfEarnings', 'debtToEbitda', 'intangiblesRatio', 'cashRatio', 'roicWaccSpread']
  };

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

      {/* 듀퐁 분석 차트 (듀퐁 탭일 때만) */}
      {activeFinTab === 'dupont' && <DuPontChart data={calculatedData} />}

      {/* 메트릭 카드 그리드 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '16px' }}>
        {metricsByTab[activeFinTab]?.map(metricKey => (
          <MetricCard key={metricKey} metricKey={metricKey} data={calculatedData} />
        ))}
      </div>
    </div>
  );
};

// ============================================
// 배당 투자 지표 탭
// ============================================
const DividendContent = ({ calculatedData, dividendInputs, setDividendInputs, quarters }) => {
  const [activeSection, setActiveSection] = useState('summary');
  
  // 배당 데이터 계산
  const dividendData = calculatedData.map((d, idx) => {
    const period = d.period;
    const input = dividendInputs[period] || {};
    
    const closePrice = d.price || parseFloat(input.closePrice) || null;
    const dps = parseFloat(input.dps) || null;
    const govtBondYield = parseFloat(input.govtBondYield) || 0.045;
    const sharesOutstanding = d.shares || parseFloat(input.sharesOutstanding) || null;
    
    const eps = d.eps;
    const netIncome = d.netIncomeTTM || (eps && sharesOutstanding ? eps * sharesOutstanding : null);
    const operatingCashFlow = d.operatingCashFlow || d.cfoTTM;
    const fcf = d.freeCashFlow || d.fcfTTM;
    
    const dividendYield = closePrice && dps ? dps / closePrice : null;
    const dividendSpread = dividendYield !== null ? dividendYield - govtBondYield : null;
    const payoutRatio = eps && eps > 0 && dps ? dps / eps : null;
    const totalDividend = dps && sharesOutstanding ? dps * sharesOutstanding : null;
    const dividendCoverage = fcf && totalDividend && totalDividend > 0 ? fcf / totalDividend : null;
    const ccr = operatingCashFlow && netIncome && netIncome > 0 ? operatingCashFlow / netIncome : null;
    const bps = d.bps;
    
    return {
      ...d, period, closePrice, dps, govtBondYield, sharesOutstanding,
      dividendYield, dividendSpread, payoutRatio, totalDividend, dividendCoverage, ccr, eps, bps, netIncome, operatingCashFlow, fcf
    };
  });

  const dividendDataWithGrowth = dividendData.map((d, idx) => {
    const prevData = idx > 0 ? dividendData[idx - 1] : null;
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

  const handleInputChange = (period, field, value) => {
    setDividendInputs(prev => ({ ...prev, [period]: { ...prev[period], [field]: value } }));
  };

  const sections = [
    { id: 'summary', name: '📊 요약', icon: '📊' },
    { id: 'tier1', name: '🥇 핵심지표', icon: '🥇' },
    { id: 'tier2', name: '🥈 중요지표', icon: '🥈' },
    { id: 'tier3', name: '🥉 참고지표', icon: '🥉' },
    { id: 'input', name: '⚙️ 데이터입력', icon: '⚙️' }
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
          
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <SignalCard title="시가배당률" value={latestData.dividendYield} format="percent" thresholds={{ green: 0.03, yellow: 0.02 }} tooltip="현재 주가 대비 연간 배당금" />
            <SignalCard title="배당 스프레드" value={latestData.dividendSpread} format="percent" thresholds={SIGNAL_THRESHOLDS.dividendSpread} tooltip="시가배당률 - 국채수익률" />
            <SignalCard title="배당성향" value={latestData.payoutRatio} format="percent" thresholds={SIGNAL_THRESHOLDS.payoutRatio} specialCheck="payoutRatio" tooltip="DPS / EPS (30~60% 적정)" />
            <SignalCard title="배당 커버리지" value={latestData.dividendCoverage} format="times" thresholds={SIGNAL_THRESHOLDS.dividendCoverage} tooltip="FCF / 총배당금" />
            <SignalCard title="현금전환비율(CCR)" value={latestData.ccr} format="times" thresholds={SIGNAL_THRESHOLDS.ccr} tooltip="영업CF / 순이익" />
            <SignalCard title="배당 연속 증가" value={dividendStreak} format="years" thresholds={SIGNAL_THRESHOLDS.dividendStreak} tooltip="DPS 연속 증가 연수" />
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
                      <td style={{ padding: '10px', textAlign: 'right', color: '#22C55E', fontFamily: 'monospace' }}>{d.dps ? `$${d.dps.toFixed(2)}` : '-'}</td>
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

      {/* 데이터 입력 */}
      {activeSection === 'input' && (
        <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
          <h4 style={{ color: '#e0e0e0', fontSize: '16px', marginBottom: '20px' }}>⚙️ 배당 데이터 입력</h4>
          
          <div style={{ marginBottom: '20px', padding: '14px', background: 'rgba(34,197,94,0.1)', borderRadius: '10px' }}>
            <p style={{ color: '#22C55E', fontSize: '13px', margin: 0 }}>
              ✅ <strong>주가는 prices 시트에서 자동 로드됩니다.</strong> DPS와 국채수익률만 입력하면 됩니다.
            </p>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ borderBottom: '2px solid rgba(255,255,255,0.1)' }}>
                  <th style={{ padding: '12px', textAlign: 'left', color: '#888', fontSize: '12px' }}>기간</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>종가 ($) 🔒</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>DPS ($)</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>국채수익률 (%)</th>
                  <th style={{ padding: '12px', textAlign: 'center', color: '#888', fontSize: '12px' }}>시가배당률</th>
                </tr>
              </thead>
              <tbody>
                {calculatedData.slice(-12).reverse().map((d, idx) => {
                  const input = dividendInputs[d.period] || {};
                  const closePrice = d.price || parseFloat(input.closePrice);
                  const dps = parseFloat(input.dps);
                  const divYield = closePrice && dps ? (dps / closePrice * 100).toFixed(2) + '%' : '-';
                  
                  return (
                    <tr key={idx} style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                      <td style={{ padding: '10px', color: '#e0e0e0', fontSize: '13px' }}>{d.period}</td>
                      <td style={{ padding: '8px', textAlign: 'center' }}>
                        <span style={{
                          display: 'inline-block', padding: '8px 12px', 
                          background: d.price ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)',
                          border: d.price ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.1)', 
                          borderRadius: '6px', color: d.price ? '#22C55E' : '#666', fontSize: '12px', fontFamily: 'monospace', minWidth: '80px'
                        }}>
                          {closePrice ? `$${closePrice.toFixed(2)}` : '-'}
                        </span>
                      </td>
                      <td style={{ padding: '8px' }}>
                        <input type="number" step="0.01" placeholder="DPS" value={input.dps || ''}
                          onChange={e => handleInputChange(d.period, 'dps', e.target.value)}
                          style={{ width: '100%', padding: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#22C55E', fontSize: '12px', textAlign: 'center', boxSizing: 'border-box' }}
                        />
                      </td>
                      <td style={{ padding: '8px' }}>
                        <input type="number" step="0.1" placeholder="4.5"
                          value={input.govtBondYield ? (parseFloat(input.govtBondYield) * 100).toFixed(1) : ''}
                          onChange={e => handleInputChange(d.period, 'govtBondYield', parseFloat(e.target.value) / 100 || '')}
                          style={{ width: '100%', padding: '8px', background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px', color: '#9CA3AF', fontSize: '12px', textAlign: 'center', boxSizing: 'border-box' }}
                        />
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center', color: '#3B82F6', fontSize: '13px', fontFamily: 'monospace' }}>{divYield}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!latestData && activeSection !== 'input' && (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>💰</div>
          <div style={{ fontSize: '15px' }}>기업을 선택하고 배당 데이터를 입력해주세요.</div>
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
    return <div style={{ textAlign: 'center', padding: '80px', color: '#666' }}><div style={{ fontSize: '56px', marginBottom: '20px' }}>🏢</div><div>기업을 선택해주세요.</div></div>;
  }

  if (loading) return <div style={{ color: '#888', padding: '60px', textAlign: 'center' }}>⏳ 로딩 중...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <h2 style={{ color: '#e0e0e0', fontSize: '20px', marginBottom: '24px' }}>🔍 기업분석: {selectedCompany}</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
        {SECTIONS.map(s => (
          <div key={s.id} style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h3 style={{ color: '#e0e0e0', fontSize: '16px', marginBottom: '16px' }}>{s.title}</h3>
            <div style={{ color: analysis[s.id] ? '#e0e0e0' : '#666', fontSize: '14px', lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>
              {analysis[s.id] || '(내용 없음 - Google Sheets에서 추가해주세요)'}
            </div>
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
        const arr = Array.isArray(data) ? data : [];
        const filtered = selectedCompany ? arr.filter(d => d.Ticker === selectedCompany) : arr;
        setJournals(filtered.sort((a, b) => new Date(b.Date) - new Date(a.Date)));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [selectedCompany]);

  const getActionStyle = (action) => {
    switch(action) {
      case '매수': return { color: '#10b981', icon: '🟢' };
      case '매도': return { color: '#ef4444', icon: '🔴' };
      default: return { color: '#f59e0b', icon: '🟡' };
    }
  };

  if (loading) return <div style={{ color: '#888', padding: '60px', textAlign: 'center' }}>⏳ 로딩 중...</div>;

  return (
    <div style={{ maxWidth: '900px', margin: '0 auto' }}>
      <h2 style={{ color: '#e0e0e0', fontSize: '20px', marginBottom: '24px' }}>📝 투자일지 {selectedCompany && `- ${selectedCompany}`}</h2>
      
      <div style={{ position: 'relative', paddingLeft: '40px' }}>
        <div style={{ position: 'absolute', left: '14px', top: 0, bottom: 0, width: '2px', background: 'rgba(255,255,255,0.1)' }} />
        {journals.map((j, idx) => {
          const style = getActionStyle(j.Action);
          return (
            <div key={idx} style={{ position: 'relative', marginBottom: '24px' }}>
              <div style={{ position: 'absolute', left: '-34px', top: '6px', width: '16px', height: '16px', borderRadius: '50%', background: style.color, border: '3px solid #1a1a2e' }} />
              <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ color: style.color, fontWeight: '600' }}>{style.icon} {j.Action}</span>
                    {j.Ticker && <span style={{ color: '#a78bfa' }}>{j.Ticker}</span>}
                  </div>
                  <span style={{ color: '#888', fontSize: '13px' }}>{j.Date}</span>
                </div>
                {j.Price && <div style={{ color: '#e0e0e0', fontSize: '22px', fontWeight: '700', marginBottom: '10px' }}>${parseFloat(j.Price).toLocaleString()}</div>}
                {j.Memo && <div style={{ color: '#a0aec0', fontSize: '14px', lineHeight: '1.8', whiteSpace: 'pre-wrap' }}>{j.Memo}</div>}
              </div>
            </div>
          );
        })}
      </div>

      {journals.length === 0 && (
        <div style={{ textAlign: 'center', padding: '80px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>📝</div>
          <div>투자일지가 없습니다. Google Sheets에서 추가해주세요.</div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 메인 앱
// ============================================
export default function FinancialDashboard() {
  const [rawData, setRawData] = useState(null);
  const [calculatedData, setCalculatedData] = useState([]);
  const [quarters, setQuarters] = useState([]);
  const [activeMainTab, setActiveMainTab] = useState('dividend');
  const [allData, setAllData] = useState([]);
  const [pricesData, setPricesData] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [prices, setPrices] = useState({});
  const [dividendInputs, setDividendInputs] = useState({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [storedPassword, setStoredPassword] = useState('');

  // 데이터 로드
  useEffect(() => {
    setIsLoading(true);
    
    Promise.all([
      fetch(API_URL).then(res => res.json()),
      fetch(`${API_URL}?sheet=prices`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=settings`).then(res => res.json()).catch(() => [])
    ])
      .then(([financialData, pricesResult, settingsData]) => {
        setAllData(financialData);
        const companyMap = new Map();
        financialData.forEach(row => {
          if (row.Ticker && row['Company Name']) companyMap.set(row.Ticker, row['Company Name']);
        });
        setCompanies(Array.from(companyMap.entries()).map(([ticker, name]) => ({ ticker, name, label: `${ticker} - ${name}` })));
        setPricesData(Array.isArray(pricesResult) ? pricesResult : []);
        const pwRow = (Array.isArray(settingsData) ? settingsData : []).find(d => d.Key === 'adminPassword');
        if (pwRow) setStoredPassword(pwRow.Value);
        setIsLoading(false);
      })
      .catch(() => setIsLoading(false));
  }, []);

  // 기업 선택 시 주가 자동 로드
  const handleCompanySelect = useCallback((ticker) => {
    setSelectedCompany(ticker);
    if (!ticker) { 
      setRawData(null); 
      setCalculatedData([]); 
      setQuarters([]); 
      setPrices({});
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
    
  }, [allData, pricesData]);

  // TTM 계산 (확장된 버전 - 성장률, 듀퐁 등 포함)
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
      
      // 전년 동기 TTM (성장률 계산용)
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
      const interestExpense = Math.abs(sumTTM(incomeStmt, 'Net Interest Expenses') || 0);
      const shares = parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[currentQ]) || 1;
      const epsTTM = sumTTM(incomeStmt, 'Basic EPS (Cont. Ops)');
      
      const totalAssets = getBSValue('Total Assets') || 1;
      const commonEquity = getBSValue('Common Equity') || 1;
      const totalEquity = getBSValue('Total Equity') || 1;
      const totalLiabilities = getBSValue('Total Liabilities') || 0;
      const totalDebt = getBSValue('Long-term Debt') || 0;
      const cash = getBSValue('Cash And Equivalents') || 0;
      const ppe = getBSValue('Property Plant And Equipment, Net') || 0;
      const goodwill = getBSValue('Goodwill') || 0;
      const intangibles = getBSValue('Other Intangibles') || 0;
      const accountsReceivable = getBSValue('Accounts Receivable') || 0;
      
      const cfo = sumTTM(cashflow, 'Cash from Operations');
      const capex = Math.abs(sumTTM(cashflow, 'Capital Expenditures') || 0);
      const da = sumTTM(cashflow, 'Depreciation & Amortization (CF)');

      // 전년 대비 성장률 계산
      const prevRevenue = sumPrevTTM(incomeStmt, 'Revenue');
      const prevEbit = sumPrevTTM(incomeStmt, 'Operating Income');
      const prevEps = hasPrevYear ? sumPrevTTM(incomeStmt, 'Basic EPS (Cont. Ops)') : null;
      const prevEbitda = prevEbit !== null ? prevEbit + (sumPrevTTM(cashflow, 'Depreciation & Amortization (CF)') || 0) : null;

      const revenueGrowth = prevRevenue && prevRevenue !== 0 ? (revenue - prevRevenue) / Math.abs(prevRevenue) : null;
      const ebitGrowth = prevEbit && prevEbit !== 0 ? (ebit - prevEbit) / Math.abs(prevEbit) : null;
      const epsGrowth = prevEps && prevEps !== 0 ? (epsTTM - prevEps) / Math.abs(prevEps) : null;
      const ebitda = ebit + da;
      const ebitdaGrowth = prevEbitda && prevEbitda !== 0 ? (ebitda - prevEbitda) / Math.abs(prevEbitda) : null;

      const price = prices[currentQ] ? parseFloat(prices[currentQ]) : null;
      const eps = netIncome / shares;
      const bps = commonEquity / shares;
      const fcf = cfo - capex;
      const marketCap = price && shares ? price * shares : null;
      const ev = marketCap !== null ? marketCap + totalDebt - cash : null;
      
      // 투하자본 및 ROIC
      const investedCapital = totalDebt + commonEquity - cash;
      const taxRate = ebt > 0 && taxExpense !== null ? Math.abs(taxExpense) / ebt : 0.21;
      const nopat = ebit * (1 - taxRate);
      const roic = investedCapital > 0 ? nopat / investedCapital : null;

      // 듀퐁 분석 지표
      const profitMarginDupont = revenue > 0 ? netIncome / revenue : null;
      const assetTurnoverDupont = totalAssets > 0 ? revenue / totalAssets : null;
      const equityMultiplier = commonEquity > 0 ? totalAssets / commonEquity : null;
      const taxBurden = ebt > 0 ? netIncome / ebt : null;
      const interestBurden = ebit > 0 ? ebt / ebit : null;

      // 고급 지표
      const croic = investedCapital > 0 ? fcf / investedCapital : null;
      const capexRatio = revenue > 0 ? capex / revenue : null;
      const qualityOfEarnings = netIncome > 0 ? cfo / netIncome : null;
      const debtToEbitda = ebitda > 0 ? totalDebt / ebitda : null;
      const intangiblesRatio = totalAssets > 0 ? (goodwill + intangibles) / totalAssets : null;
      const cashRatio = totalAssets > 0 ? cash / totalAssets : null;
      
      // WACC 근사 계산 (간단 버전)
      const E = commonEquity;
      const D = totalDebt;
      const V = E + D;
      const costOfEquity = 0.10;
      const costOfDebt = 0.05;
      const calculatedWacc = V > 0 ? (E / V) * costOfEquity + (D / V) * costOfDebt * (1 - taxRate) : costOfEquity;
      const roicWaccSpread = roic !== null ? roic - calculatedWacc : null;

      // 밸류에이션 지표
      const earningsYield = price && eps > 0 ? eps / price : null;
      const fcfYield = marketCap && fcf ? fcf / marketCap : null;
      const evFcf = ev && fcf > 0 ? ev / fcf : null;

      result.push({
        period: currentQ,
        // 원본 TTM 데이터
        revenue, grossProfit, ebit, netIncome, ebitda, cfo, fcf, da,
        totalAssets, commonEquity, totalLiabilities, totalDebt, cash,
        shares, price, marketCap, ev, eps, bps,
        // 성장률
        revenueGrowth, epsGrowth, ebitGrowth, ebitdaGrowth,
        // 수익성
        grossMargin: revenue > 0 ? grossProfit / revenue : null,
        operatingMargin: revenue > 0 ? ebit / revenue : null,
        netProfitMargin: revenue > 0 ? netIncome / revenue : null,
        ebitdaMargin: revenue > 0 ? ebitda / revenue : null,
        roe: commonEquity > 0 ? netIncome / commonEquity : null,
        roa: totalAssets > 0 ? netIncome / totalAssets : null,
        roic,
        // 효율성
        totalAssetTurnover: totalAssets > 0 ? revenue / totalAssets : null,
        ppeTurnover: ppe > 0 ? revenue / ppe : null,
        receivablesTurnover: accountsReceivable > 0 ? revenue / accountsReceivable : null,
        // 안정성
        debtToEquity: totalEquity > 0 ? totalLiabilities / totalEquity : null,
        interestCoverage: interestExpense > 0 ? ebit / interestExpense : null,
        leverageRatio: totalAssets > 0 ? totalDebt / totalAssets : null,
        // 현금흐름
        operatingCashFlow: cfo,
        freeCashFlow: fcf,
        fcfMargin: revenue > 0 ? fcf / revenue : null,
        // 밸류에이션
        per: price && eps > 0 ? price / eps : null,
        pbr: price && bps > 0 ? price / bps : null,
        evEbitda: ev && ebitda > 0 ? ev / ebitda : null,
        earningsYield,
        dividendYield: null, // 배당 데이터 별도 입력 필요
        fcfYield,
        evFcf,
        // 듀퐁
        profitMarginDupont,
        assetTurnoverDupont,
        equityMultiplier,
        taxBurden,
        interestBurden,
        // 고급 지표
        croic,
        capexRatio,
        qualityOfEarnings,
        debtToEbitda,
        intangiblesRatio,
        cashRatio,
        roicWaccSpread,
        calculatedWacc,
        // TTM 참조용
        netIncomeTTM: netIncome,
        cfoTTM: cfo,
        fcfTTM: fcf
      });
    }
    setCalculatedData(result);
  }, [rawData, prices]);

  const handleAdminLogin = () => {
    if (adminPassword === storedPassword) {
      setIsAdmin(true);
      setShowLoginModal(false);
      setAdminPassword('');
    } else {
      alert('비밀번호가 틀렸습니다.');
    }
  };

  const mainTabs = [
    { id: 'dividend', name: '💰 배당투자', icon: '💰' },
    { id: 'financial', name: '📊 재무지표', icon: '📊' },
    { id: 'analysis', name: '🔍 기업분석', icon: '🔍' },
    { id: 'journal', name: '📝 투자일지', icon: '📝' },
    { id: 'quotes', name: '💬 투자명언', icon: '💬' }
  ];

  const loadedPriceCount = Object.keys(prices).length;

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
          {selectedCompany && loadedPriceCount > 0 && (
            <span style={{ padding: '6px 12px', background: 'rgba(34,197,94,0.15)', borderRadius: '20px', color: '#22C55E', fontSize: '11px' }}>
              ✅ 주가 {loadedPriceCount}개 자동로드
            </span>
          )}
          {isAdmin ? (
            <button onClick={() => setIsAdmin(false)} style={{
              padding: '10px 16px', background: 'rgba(16,185,129,0.2)',
              border: 'none', borderRadius: '8px', color: '#10b981', cursor: 'pointer', fontSize: '13px'
            }}>🔓 관리자</button>
          ) : (
            <button onClick={() => setShowLoginModal(true)} style={{
              padding: '10px 16px', background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
              color: '#888', cursor: 'pointer', fontSize: '13px'
            }}>🔒 로그인</button>
          )}
        </div>
      </header>

      {/* 배너 카드 (복구) */}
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
        {activeMainTab === 'dividend' && (
          <DividendContent
            calculatedData={calculatedData}
            dividendInputs={dividendInputs}
            setDividendInputs={setDividendInputs}
            quarters={quarters}
          />
        )}

        {activeMainTab === 'financial' && (
          <FinancialMetricsContent calculatedData={calculatedData} />
        )}

        {activeMainTab === 'analysis' && <AnalysisContent selectedCompany={selectedCompany} />}
        {activeMainTab === 'journal' && <JournalContent selectedCompany={selectedCompany} />}
        {activeMainTab === 'quotes' && <QuotesContent />}
      </main>

      {/* 로그인 모달 */}
      <Modal isOpen={showLoginModal} onClose={() => setShowLoginModal(false)} title="🔒 관리자 로그인" width="400px">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <input type="password" placeholder="비밀번호" value={adminPassword}
            onChange={e => setAdminPassword(e.target.value)}
            onKeyPress={e => e.key === 'Enter' && handleAdminLogin()}
            style={{ padding: '14px', background: 'rgba(0,0,0,0.2)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', color: '#e0e0e0' }}
          />
          <button onClick={handleAdminLogin} style={{
            padding: '14px', background: 'linear-gradient(135deg, #22C55E 0%, #16A34A 100%)',
            border: 'none', borderRadius: '8px', color: '#fff', cursor: 'pointer', fontWeight: '600'
          }}>로그인</button>
        </div>
      </Modal>
    </div>
  );
}
