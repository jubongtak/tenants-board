import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AppDialogHost from './components/AppDialogHost.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { startThemeSync } from './utils/theme.js'
import LegalPage from './components/legal/LegalPage.jsx'
import { getLegalTabFromPath } from './components/legal/legalRoute.js'

// 화면 테마: 시스템 다크모드 변경·다른 탭에서 바꾼 설정을 실시간 반영 (첫 적용은 index.html 인라인 스크립트)
startThemeSync()

const legalTab = getLegalTabFromPath(window.location.pathname)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      {/* /terms·/privacy: 로그인 없이 보는 약관 페이지 (앱 화면은 그리지 않음) */}
      {legalTab ? <LegalPage tab={legalTab} /> : <App />}
      {/* 화면 안 확인창·안내 배너 (브라우저 기본 대화상자 대체). 로그인 전·후 모든 화면 공통 */}
      <AppDialogHost />
    </ErrorBoundary>
  </StrictMode>,
)
