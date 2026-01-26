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
    'Cash And Equivalents': 'Cash And Equivalents', 'Long-term Debt': 'Long-term Debt'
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
// 배당 투자 지표 탭
// ============================================
const DividendContent = ({ calculatedData, dividendInputs, setDividendInputs, quarters }) => {
  const [activeSection, setActiveSection] = useState('summary');
  
  // 배당 데이터 계산
  const dividendData = calculatedData.map((d, idx) => {
    const period = d.period;
    const input = dividendInputs[period] || {};
    
    // 주가는 calculatedData에서 자동으로 가져옴 (prices 시트에서 로드됨)
    const closePrice = d.price || parseFloat(input.closePrice) || null;
    const dps = parseFloat(input.dps) || null;
    const govtBondYield = parseFloat(input.govtBondYield) || 0.045; // 기본 4.5%
    const sharesOutstanding = d.shares || parseFloat(input.sharesOutstanding) || null;
    
    const eps = d.eps;
    const netIncome = d.netIncomeTTM || (eps && sharesOutstanding ? eps * sharesOutstanding : null);
    const operatingCashFlow = d.operatingCashFlow || d.cfoTTM;
    const fcf = d.freeCashFlow || d.fcfTTM;
    
    // 시가배당률
    const dividendYield = closePrice && dps ? dps / closePrice : null;
    
    // 배당 스프레드
    const dividendSpread = dividendYield !== null ? dividendYield - govtBondYield : null;
    
    // 배당성향
    const payoutRatio = eps && eps > 0 && dps ? dps / eps : null;
    
    // 총배당금
    const totalDividend = dps && sharesOutstanding ? dps * sharesOutstanding : null;
    
    // 배당 커버리지
    const dividendCoverage = fcf && totalDividend && totalDividend > 0 ? fcf / totalDividend : null;
    
    // CCR (현금전환비율)
    const ccr = operatingCashFlow && netIncome && netIncome > 0 ? operatingCashFlow / netIncome : null;
    
    // BPS
    const bps = d.bps;
    
    return {
      ...d,
      period,
      closePrice,
      dps,
      govtBondYield,
      sharesOutstanding,
      dividendYield,
      dividendSpread,
      payoutRatio,
      totalDividend,
      dividendCoverage,
      ccr,
      eps,
      bps,
      netIncome,
      operatingCashFlow,
      fcf
    };
  });

  // DPS 성장률 및 연속 증가 연수 계산
  const dividendDataWithGrowth = dividendData.map((d, idx) => {
    const prevData = idx > 0 ? dividendData[idx - 1] : null;
    
    const dpsGrowthRate = prevData && prevData.dps && prevData.dps > 0 && d.dps !== null
      ? (d.dps - prevData.dps) / prevData.dps
      : null;
    
    const epsGrowthRate = prevData && prevData.eps && Math.abs(prevData.eps) > 0 && d.eps !== null
      ? (d.eps - prevData.eps) / Math.abs(prevData.eps)
      : null;
    
    const bpsGrowthRate = prevData && prevData.bps && prevData.bps > 0 && d.bps !== null
      ? (d.bps - prevData.bps) / prevData.bps
      : null;
    
    return { ...d, dpsGrowthRate, epsGrowthRate, bpsGrowthRate };
  });

  // 배당 연속 증가 연수 계산
  const calculateDividendStreak = () => {
    let streak = 0;
    for (let i = dividendDataWithGrowth.length - 1; i > 0; i--) {
      const current = dividendDataWithGrowth[i];
      const previous = dividendDataWithGrowth[i - 1];
      if (current.dps && previous.dps && current.dps > previous.dps) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  };

  const dividendStreak = calculateDividendStreak();
  const latestData = dividendDataWithGrowth.length > 0 ? dividendDataWithGrowth[dividendDataWithGrowth.length - 1] : null;

  // 입력 핸들러
  const handleInputChange = (period, field, value) => {
    setDividendInputs(prev => ({
      ...prev,
      [period]: { ...prev[period], [field]: value }
    }));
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
      {/* 섹션 탭 */}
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
          
          {/* 핵심 지표 카드 그리드 */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <SignalCard
              title="시가배당률"
              value={latestData.dividendYield}
              format="percent"
              thresholds={{ green: 0.03, yellow: 0.02 }}
              tooltip="현재 주가 대비 연간 배당금"
            />
            <SignalCard
              title="배당 스프레드"
              value={latestData.dividendSpread}
              format="percent"
              thresholds={SIGNAL_THRESHOLDS.dividendSpread}
              tooltip="시가배당률 - 국채수익률"
            />
            <SignalCard
              title="배당성향"
              value={latestData.payoutRatio}
              format="percent"
              thresholds={SIGNAL_THRESHOLDS.payoutRatio}
              specialCheck="payoutRatio"
              tooltip="DPS / EPS (30~60% 적정)"
            />
            <SignalCard
              title="배당 커버리지"
              value={latestData.dividendCoverage}
              format="times"
              thresholds={SIGNAL_THRESHOLDS.dividendCoverage}
              tooltip="FCF / 총배당금"
            />
            <SignalCard
              title="현금전환비율(CCR)"
              value={latestData.ccr}
              format="times"
              thresholds={SIGNAL_THRESHOLDS.ccr}
              tooltip="영업CF / 순이익"
            />
            <SignalCard
              title="배당 연속 증가"
              value={dividendStreak}
              format="years"
              thresholds={SIGNAL_THRESHOLDS.dividendStreak}
              tooltip="DPS 연속 증가 연수"
            />
          </div>

          {/* 배당 건전성 요약 */}
          <div style={{
            background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '16px', padding: '20px', border: '1px solid rgba(34,197,94,0.3)', marginBottom: '24px'
          }}>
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
                <div key={idx} style={{
                  display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 14px',
                  background: 'rgba(0,0,0,0.2)', borderRadius: '8px'
                }}>
                  <span style={{ fontSize: '16px' }}>{item.icon}</span>
                  <span style={{ color: '#a0aec0', fontSize: '13px' }}>{item.label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* 최근 데이터 테이블 */}
          <div style={{
            background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)'
          }}>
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
                      <td style={{ padding: '10px', textAlign: 'right', color: '#60a5fa', fontFamily: 'monospace' }}>
                        {d.closePrice ? `$${d.closePrice.toFixed(2)}` : '-'}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#22C55E', fontFamily: 'monospace' }}>
                        {d.dps ? `$${d.dps.toFixed(2)}` : '-'}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#3B82F6', fontFamily: 'monospace' }}>
                        {formatValue(d.dividendYield, 'percent')}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#F59E0B', fontFamily: 'monospace' }}>
                        {formatValue(d.payoutRatio, 'percent')}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#8B5CF6', fontFamily: 'monospace' }}>
                        {formatValue(d.dividendCoverage, 'times')}
                      </td>
                      <td style={{ padding: '10px', textAlign: 'right', color: '#06B6D4', fontFamily: 'monospace' }}>
                        {formatValue(d.ccr, 'times')}
                      </td>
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
          {/* 시가배당률 vs 국채수익률 */}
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
            <div style={{ padding: '12px', background: 'rgba(59,130,246,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#60a5fa', fontSize: '12px', margin: 0 }}>
                💡 <strong>시가배당률</strong>이 <strong>국채수익률</strong>보다 높으면 상대적으로 매력적입니다. 스프레드가 1%p 이상이면 양호합니다.
              </p>
            </div>
          </div>

          {/* DPS 추이 */}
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

          {/* 배당성향 추이 */}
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
            <div style={{ padding: '12px', background: 'rgba(139,92,246,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#a78bfa', fontSize: '12px', margin: 0 }}>
                💡 <strong>30~60%</strong>가 건전한 배당성향입니다. 80% 초과 시 배당 지속가능성 우려, 100% 초과 시 적자배당 상태입니다.
              </p>
            </div>
          </div>

          {/* FCF vs 총배당금 */}
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>💰 FCF vs 총배당금 (배당 커버리지)</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}B` : v.toFixed(0)} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend />
                  <Bar dataKey="fcf" name="FCF" fill="#06B6D4" />
                  <Bar dataKey="totalDividend" name="총배당금" fill="#EC4899" />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div style={{ padding: '12px', background: 'rgba(6,182,212,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#22D3EE', fontSize: '12px', margin: 0 }}>
                💡 <strong>FCF &gt; 총배당금</strong>이어야 배당 지속 가능. FCF가 총배당금의 1.5배 이상이면 안정적입니다.
              </p>
            </div>
          </div>

          {/* CCR 추이 */}
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>🔄 현금전환비율 (CCR) 추이</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${v.toFixed(1)}x`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${v?.toFixed(2)}x`]} />
                  <ReferenceLine y={1} stroke="#22C55E" strokeDasharray="3 3" label={{ value: '1.0x', fill: '#22C55E', fontSize: 10 }} />
                  <Bar dataKey="ccr" name="CCR" fill="#14B8A6" />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div style={{ padding: '12px', background: 'rgba(20,184,166,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#2DD4BF', fontSize: '12px', margin: 0 }}>
                💡 <strong>CCR ≥ 1.0</strong>이면 회계이익만큼 현금이 실제로 유입됨 (이익의 질 양호). 지속적으로 1 미만이면 점검 필요.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tier 2: 중요 지표 */}
      {activeSection === 'tier2' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* EPS vs DPS */}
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
            <div style={{ padding: '12px', background: 'rgba(139,92,246,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#a78bfa', fontSize: '12px', margin: 0 }}>
                💡 <strong>EPS &gt; DPS</strong> 유지가 필수. EPS &lt; DPS면 적자배당 상태로 지속 불가능합니다.
              </p>
            </div>
          </div>

          {/* 순이익 & 영업CF */}
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>💵 순이익 vs 영업현금흐름</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => v >= 1000 ? `${(v/1000).toFixed(0)}B` : v.toFixed(0)} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend />
                  <Line type="monotone" dataKey="netIncome" name="순이익" stroke="#8B5CF6" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="operatingCashFlow" name="영업CF" stroke="#0EA5E9" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ROE 추이 */}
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
            <div style={{ padding: '12px', background: 'rgba(249,115,22,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#FB923C', fontSize: '12px', margin: 0 }}>
                💡 <strong>ROE 10% 이상</strong>이면 양호. ROE &gt; 배당성향이면 내부유보 통한 성장 가능.
              </p>
            </div>
          </div>

          {/* BPS 증가율 */}
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📊 BPS 증가율</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis yAxisId="left" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} />
                  <Legend />
                  <Bar yAxisId="left" dataKey="bps" name="BPS ($)" fill="#3B82F6" />
                  <Line yAxisId="right" type="monotone" dataKey="bpsGrowthRate" name="BPS 증가율" stroke="#10B981" strokeWidth={2} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Tier 3: 참고 지표 */}
      {activeSection === 'tier3' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* PER / PBR */}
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
            <div style={{ padding: '12px', background: 'rgba(236,72,153,0.1)', borderRadius: '8px', marginTop: '12px' }}>
              <p style={{ color: '#F472B6', fontSize: '12px', margin: 0 }}>
                💡 배당주는 보통 <strong>저PER (10~15배 이하)</strong>을 선호. 저PER + 고배당 = 가치형 배당주.
              </p>
            </div>
          </div>

          {/* ROA */}
          <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
            <h4 style={{ color: '#e0e0e0', fontSize: '15px', marginBottom: '16px' }}>📈 ROA 추이</h4>
            <div style={{ height: '280px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={dividendDataWithGrowth} margin={{ top: 20, right: 30, left: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.1)" />
                  <XAxis dataKey="period" stroke="#666" tick={{ fill: '#888', fontSize: 10 }} angle={-45} textAnchor="end" />
                  <YAxis stroke="#666" tick={{ fill: '#888', fontSize: 10 }} tickFormatter={v => `${(v*100).toFixed(1)}%`} />
                  <Tooltip contentStyle={{ background: 'rgba(26,26,46,0.95)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px' }} formatter={v => [`${(v*100).toFixed(2)}%`]} />
                  <ReferenceLine y={0.05} stroke="#22C55E" strokeDasharray="3 3" label={{ value: '5%', fill: '#22C55E', fontSize: 10 }} />
                  <Area type="monotone" dataKey="roa" name="ROA" fill="rgba(251,146,60,0.2)" stroke="#FB923C" strokeWidth={2} />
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
                          borderRadius: '6px',
                          color: d.price ? '#22C55E' : '#666', fontSize: '12px', fontFamily: 'monospace',
                          minWidth: '80px'
                        }}>
                          {closePrice ? `$${closePrice.toFixed(2)}` : '-'}
                        </span>
                      </td>
                      <td style={{ padding: '8px' }}>
                        <input
                          type="number"
                          step="0.01"
                          placeholder="DPS"
                          value={input.dps || ''}
                          onChange={e => handleInputChange(d.period, 'dps', e.target.value)}
                          style={{
                            width: '100%', padding: '8px', background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px',
                            color: '#22C55E', fontSize: '12px', textAlign: 'center', boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '8px' }}>
                        <input
                          type="number"
                          step="0.1"
                          placeholder="4.5"
                          value={input.govtBondYield ? (parseFloat(input.govtBondYield) * 100).toFixed(1) : ''}
                          onChange={e => handleInputChange(d.period, 'govtBondYield', parseFloat(e.target.value) / 100 || '')}
                          style={{
                            width: '100%', padding: '8px', background: 'rgba(255,255,255,0.05)',
                            border: '1px solid rgba(255,255,255,0.1)', borderRadius: '6px',
                            color: '#9CA3AF', fontSize: '12px', textAlign: 'center', boxSizing: 'border-box'
                          }}
                        />
                      </td>
                      <td style={{ padding: '10px', textAlign: 'center', color: '#3B82F6', fontSize: '13px', fontFamily: 'monospace' }}>
                        {divYield}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 데이터 없음 */}
      {!latestData && activeSection !== 'input' && (
        <div style={{ textAlign: 'center', padding: '80px 20px', color: '#666' }}>
          <div style={{ fontSize: '56px', marginBottom: '20px' }}>💰</div>
          <div style={{ fontSize: '15px' }}>기업을 선택하고 배당 데이터를 입력해주세요.</div>
          <div style={{ fontSize: '13px', marginTop: '8px', color: '#888' }}>
            ⚙️ 데이터입력 탭에서 DPS, 국채수익률을 입력하면 지표가 계산됩니다.
          </div>
        </div>
      )}
    </div>
  );
};

// ============================================
// 투자 명언 탭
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
          padding: '10px 14px', background: 'rgba(255,255,255,0.05)',
          border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px',
          color: '#e0e0e0', fontSize: '13px', marginLeft: 'auto'
        }}>
          <option value="all">전체 ({quotes.length})</option>
          {authors.filter(a => a !== 'all').map(author => (
            <option key={author} value={author}>{author}</option>
          ))}
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {filtered.map((q, idx) => (
          <div key={idx} style={{
            background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)',
            borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <div style={{
                width: '44px', height: '44px', borderRadius: '50%',
                background: 'linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '18px'
              }}>👤</div>
              <div>
                <div style={{ color: '#e0e0e0', fontSize: '15px', fontWeight: '600' }}>{q.AuthorKr || q.Author}</div>
                {q.AuthorKr && q.Author && <div style={{ color: '#888', fontSize: '12px' }}>{q.Author}</div>}
              </div>
              {q.Category && (
                <span style={{
                  marginLeft: 'auto', padding: '5px 12px', background: 'rgba(139,92,246,0.15)',
                  borderRadius: '20px', color: '#a78bfa', fontSize: '12px'
                }}>#{q.Category}</span>
              )}
            </div>
            {q.Quote && (
              <blockquote style={{
                fontSize: '15px', fontStyle: 'italic', color: '#a0aec0', lineHeight: '1.7',
                margin: '0 0 12px 0', paddingLeft: '16px', borderLeft: '3px solid #3b82f6'
              }}>"{q.Quote}"</blockquote>
            )}
            {q.QuoteKr && (
              <p style={{ fontSize: '15px', color: '#e0e0e0', margin: '0 0 0 16px', lineHeight: '1.7' }}>
                "{q.QuoteKr}"
              </p>
            )}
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
// 기업분석 탭 (간소화)
// ============================================
const AnalysisContent = ({ selectedCompany, isAdmin }) => {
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
// 투자일지 탭 (간소화)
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
// 지표 차트 카드 (간소화)
// ============================================
const MetricCard = ({ title, value, format, data, dataKey, color = '#10b981' }) => {
  const validData = data.filter(d => d[dataKey] !== null && !isNaN(d[dataKey]) && isFinite(d[dataKey]));
  
  return (
    <div style={{ background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '12px' }}>
        <span style={{ color: '#888', fontSize: '13px' }}>{title}</span>
        <span style={{ color: color, fontSize: '20px', fontWeight: '700', fontFamily: 'monospace' }}>{formatValue(value, format)}</span>
      </div>
      <div style={{ height: '100px' }}>
        {validData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
              <Line type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div style={{ height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#666', fontSize: '12px' }}>데이터 없음</div>
        )}
      </div>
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
  const [pricesData, setPricesData] = useState([]); // prices 시트 데이터
  const [companies, setCompanies] = useState([]);
  const [selectedCompany, setSelectedCompany] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [prices, setPrices] = useState({});
  const [dividendInputs, setDividendInputs] = useState({});
  const [isAdmin, setIsAdmin] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [storedPassword, setStoredPassword] = useState('');

  // 데이터 로드 (재무 데이터 + prices 데이터)
  useEffect(() => {
    setIsLoading(true);
    
    // 재무 데이터와 prices 데이터를 동시에 로드
    Promise.all([
      fetch(API_URL).then(res => res.json()),
      fetch(`${API_URL}?sheet=prices`).then(res => res.json()).catch(() => []),
      fetch(`${API_URL}?sheet=settings`).then(res => res.json()).catch(() => [])
    ])
      .then(([financialData, pricesResult, settingsData]) => {
        // 재무 데이터 처리
        setAllData(financialData);
        const companyMap = new Map();
        financialData.forEach(row => {
          if (row.Ticker && row['Company Name']) companyMap.set(row.Ticker, row['Company Name']);
        });
        setCompanies(Array.from(companyMap.entries()).map(([ticker, name]) => ({ ticker, name, label: `${ticker} - ${name}` })));
        
        // prices 데이터 저장
        setPricesData(Array.isArray(pricesResult) ? pricesResult : []);
        
        // 설정 데이터 처리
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
    
    // 재무 데이터 변환
    const companyData = allData.filter(row => row.Ticker === ticker);
    if (companyData.length === 0) return;
    const sheets = transformToSheetFormat(companyData);
    setRawData(sheets);
    setQuarters(sheets._quarters || []);
    
    // prices 시트에서 해당 기업의 주가 자동 로드
    const companyPrices = pricesData.filter(p => p.Ticker === ticker);
    const priceMap = {};
    companyPrices.forEach(p => {
      // Period 형식: "2024-1Q" -> convertPeriod로 "Q1 2024"로 변환
      const convertedPeriod = convertPeriod(p.Period);
      const price = parseFloat(p.ClosePrice);
      if (convertedPeriod && !isNaN(price)) {
        priceMap[convertedPeriod] = price.toString();
      }
    });
    setPrices(priceMap);
    
  }, [allData, pricesData]);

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

      const sumTTM = (sheet, acc) => ttmQ.reduce((s, q) => s + (parseValue(sheet[acc]?.[q]) || 0), 0);
      const getBSValue = (acc) => parseValue(balanceSheet[acc]?.[currentQ]);

      const revenue = sumTTM(incomeStmt, 'Revenue');
      const grossProfit = sumTTM(incomeStmt, 'Gross Profit');
      const ebit = sumTTM(incomeStmt, 'Operating Income');
      const netIncome = sumTTM(incomeStmt, 'Net Income to Stockholders');
      const shares = parseValue(incomeStmt['Weighted Average Basic Shares Out.']?.[currentQ]) || 1;
      const totalAssets = getBSValue('Total Assets') || 1;
      const commonEquity = getBSValue('Common Equity') || 1;
      const totalLiabilities = getBSValue('Total Liabilities') || 0;
      const totalDebt = getBSValue('Long-term Debt') || 0;
      const cash = getBSValue('Cash And Equivalents') || 0;
      const cfo = sumTTM(cashflow, 'Cash from Operations');
      const capex = Math.abs(sumTTM(cashflow, 'Capital Expenditures') || 0);
      const da = sumTTM(cashflow, 'Depreciation & Amortization (CF)');

      // prices 시트에서 자동 로드된 주가 사용
      const price = prices[currentQ] ? parseFloat(prices[currentQ]) : null;
      const eps = netIncome / shares;
      const bps = commonEquity / shares;
      const fcf = cfo - capex;
      const ebitda = ebit + da;
      const marketCap = price && shares ? price * shares : null;
      const ev = marketCap !== null ? marketCap + totalDebt - cash : null;

      result.push({
        period: currentQ,
        revenue, grossProfit, ebit, netIncome, ebitda, cfo, fcf, da,
        totalAssets, commonEquity, totalLiabilities, totalDebt, cash,
        shares, price, marketCap, ev, eps, bps,
        grossMargin: revenue > 0 ? grossProfit / revenue : null,
        operatingMargin: revenue > 0 ? ebit / revenue : null,
        netProfitMargin: revenue > 0 ? netIncome / revenue : null,
        roe: commonEquity > 0 ? netIncome / commonEquity : null,
        roa: totalAssets > 0 ? netIncome / totalAssets : null,
        debtToEquity: commonEquity > 0 ? totalLiabilities / commonEquity : null,
        per: price && eps > 0 ? price / eps : null,
        pbr: price && bps > 0 ? price / bps : null,
        evEbitda: ev && ebitda > 0 ? ev / ebitda : null,
        fcfMargin: revenue > 0 ? fcf / revenue : null,
        operatingCashFlow: cfo,
        freeCashFlow: fcf,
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

  const latestData = calculatedData.length > 0 ? calculatedData[calculatedData.length - 1] : null;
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
          {/* 주가 로드 상태 표시 */}
          {selectedCompany && loadedPriceCount > 0 && (
            <span style={{ 
              padding: '6px 12px', 
              background: 'rgba(34,197,94,0.15)', 
              borderRadius: '20px', 
              color: '#22C55E', 
              fontSize: '11px' 
            }}>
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
      <main style={{ padding: '24px', minHeight: 'calc(100vh - 140px)' }}>
        {activeMainTab === 'dividend' && (
          <DividendContent
            calculatedData={calculatedData}
            dividendInputs={dividendInputs}
            setDividendInputs={setDividendInputs}
            quarters={quarters}
          />
        )}

        {activeMainTab === 'financial' && (
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <h2 style={{ color: '#e0e0e0', fontSize: '20px', marginBottom: '24px' }}>📊 핵심 재무지표</h2>
            
            {calculatedData.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '80px', color: '#666' }}>
                <div style={{ fontSize: '56px', marginBottom: '20px' }}>📊</div>
                <div>{isLoading ? '로딩 중...' : '기업을 선택해주세요'}</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '16px' }}>
                <MetricCard title="영업이익률" value={latestData?.operatingMargin} format="percent" data={calculatedData} dataKey="operatingMargin" color="#10b981" />
                <MetricCard title="순이익률" value={latestData?.netProfitMargin} format="percent" data={calculatedData} dataKey="netProfitMargin" color="#3b82f6" />
                <MetricCard title="ROE" value={latestData?.roe} format="percent" data={calculatedData} dataKey="roe" color="#f59e0b" />
                <MetricCard title="ROA" value={latestData?.roa} format="percent" data={calculatedData} dataKey="roa" color="#ec4899" />
                <MetricCard title="부채비율" value={latestData?.debtToEquity} format="times" data={calculatedData} dataKey="debtToEquity" color="#ef4444" />
                <MetricCard title="FCF 마진" value={latestData?.fcfMargin} format="percent" data={calculatedData} dataKey="fcfMargin" color="#06b6d4" />
                <MetricCard title="PER" value={latestData?.per} format="times" data={calculatedData} dataKey="per" color="#8b5cf6" />
                <MetricCard title="PBR" value={latestData?.pbr} format="times" data={calculatedData} dataKey="pbr" color="#d946ef" />
                <MetricCard title="EV/EBITDA" value={latestData?.evEbitda} format="times" data={calculatedData} dataKey="evEbitda" color="#14b8a6" />
              </div>
            )}

            {/* 주가 표시 (자동 로드됨) */}
            {quarters.length > 0 && (
              <div style={{ marginTop: '32px', background: 'linear-gradient(145deg, #1a1a2e 0%, #16213e 100%)', borderRadius: '16px', padding: '24px', border: '1px solid rgba(255,255,255,0.1)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ color: '#e0e0e0', fontSize: '16px', margin: 0 }}>💹 분기별 주가 (prices 시트에서 자동 로드)</h3>
                  <span style={{ color: '#22C55E', fontSize: '12px' }}>✅ Google Sheets 연동</span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: '10px' }}>
                  {calculatedData.slice(-8).reverse().map(d => (
                    <div key={d.period} style={{
                      padding: '12px', 
                      background: d.price ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.02)', 
                      borderRadius: '8px',
                      border: d.price ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(255,255,255,0.05)'
                    }}>
                      <div style={{ color: '#888', fontSize: '11px', marginBottom: '4px' }}>{d.period}</div>
                      <div style={{ 
                        color: d.price ? '#22C55E' : '#444', 
                        fontSize: '16px', 
                        fontWeight: '600',
                        fontFamily: 'monospace'
                      }}>
                        {d.price ? `$${d.price.toFixed(2)}` : '-'}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {activeMainTab === 'analysis' && <AnalysisContent selectedCompany={selectedCompany} isAdmin={isAdmin} />}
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
