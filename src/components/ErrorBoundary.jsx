import React from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { FEEDBACK_URL } from '../data/feedback';

// 화면을 그리다 오류가 나면 빈 화면 대신 보여 주는 안내. 오류 내용은 화면에 보이거나 전송하지 않음
export default class ErrorBoundary extends React.Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <main translate="no" className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div
          role="alert"
          className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-5 break-keep"
        >
          <div className="space-y-2">
            <h1 className="text-xl font-extrabold text-slate-900">화면을 불러오지 못했어요</h1>
            <p className="text-base text-slate-600 leading-relaxed">
              아래 [새로고침]을 눌러 주세요. 그래도 같은 화면이 나오면{' '}
              <span className="whitespace-nowrap">[오류 알리기]로</span> 알려 주세요.
            </p>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-base font-bold rounded-xl transition cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              새로고침
            </button>
            {FEEDBACK_URL && (
              <a
                href={FEEDBACK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-slate-200 text-slate-700 hover:bg-slate-100 text-base font-bold rounded-xl transition"
              >
                오류 알리기
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            )}
            {FEEDBACK_URL && (
              <p className="text-sm text-slate-500">
                새 창으로 열려요. 임차인 정보나 계약 내용은 적지 말아 주세요.
              </p>
            )}
          </div>
        </div>
      </main>
    );
  }
}
