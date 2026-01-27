// Vercel Serverless Function - Google Sheets 프록시 (다중 시트 지원)
export default async function handler(req, res) {
  // CORS 헤더 설정
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET');
  
  const GOOGLE_APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxooH16_9TZHMKXY5BTACc6dowYXQtP1NtKj3PrRcsJOS8UN057NgIXeCEnEV0-CraY7Q/exec';
  
  // sheet 파라미터 가져오기 (배열일 경우 첫 번째 값 사용)
  let sheet = req.query.sheet;
  if (Array.isArray(sheet)) {
    sheet = sheet[0];
  }
  
  try {
    const url = sheet 
      ? `${GOOGLE_APPS_SCRIPT_URL}?sheet=${encodeURIComponent(String(sheet))}`
      : GOOGLE_APPS_SCRIPT_URL;
    
    const response = await fetch(url);
    
    if (!response.ok) {
      throw new Error(`Google Apps Script error: ${response.status}`);
    }
    
    const data = await response.json();
    
    res.status(200).json(data);
  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: error.message });
  }
}
