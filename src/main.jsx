import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AppDialogHost from './components/AppDialogHost.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
    {/* 화면 안 확인창·안내 배너 (브라우저 기본 대화상자 대체). 로그인 전·후 모든 화면 공통 */}
    <AppDialogHost />
  </StrictMode>,
)
