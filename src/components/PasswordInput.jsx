import React, { useState } from 'react';

/**
 * 비밀번호 입력칸 + [보기]/[숨기기] 버튼
 * - 아이콘만으로는 뜻을 알기 어려워 글자로 표시. 누르는 영역 44px 이상
 * - 나머지 속성은 input 에 그대로 전달
 */
export default function PasswordInput({ className = '', ...inputProps }) {
  const [visible, setVisible] = useState(false);
  const fieldName = inputProps['aria-label'] || inputProps.placeholder || '비밀번호';
  return (
    <div className="relative">
      <input
        {...inputProps}
        type={visible ? 'text' : 'password'}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={`${className} min-h-[44px] pr-[4.5rem]`}
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={`${fieldName} ${visible ? '숨기기' : '보기'}`}
        className="absolute inset-y-0 right-0 min-w-[44px] px-3 text-sm font-semibold text-blue-700 hover:text-blue-800 rounded-r-xl cursor-pointer"
      >
        {visible ? '숨기기' : '보기'}
      </button>
    </div>
  );
}
