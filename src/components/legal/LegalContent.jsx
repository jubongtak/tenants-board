import React from 'react';
import { APP_NAME } from '../../lib/appName';
import { BUSINESS_INFO } from '../../data/businessInfo';

// 이용약관·개인정보 처리방침 본문 (창과 /terms·/privacy 페이지가 함께 사용)
// 근거: 개인정보 보호법 제30조①(처리방침 필수 항목), 제28조의8(국외 이전), 제26조(위탁·재위탁), 제24조의2(주민등록번호)
export const LEGAL_DATES = {
  terms: { effective: '2026년 12월 25일', previous: '2026년 12월 17일' },
  privacy: { effective: '2027년 1월 1일', previous: '2026년 12월 25일' },
};

const H = ({ children }) => <h3 className="font-extrabold text-slate-900 text-[15px]">{children}</h3>;
const Section = ({ children }) => <section className="space-y-1.5">{children}</section>;

// 처리 업무를 맡기는 곳 (데이터가 국외에 저장·전송됨)
const PROCESSORS = [
  {
    name: 'Supabase',
    contact: 'privacy@supabase.com',
    task: '데이터베이스 저장, 로그인 인증, 사진·PDF 파일 저장',
    country: '일본 (도쿄 리전)',
    items: '회원 정보, 임대 관리 입력 정보, 계약서·현장 사진·PDF, 접속·인증 기록',
  },
  {
    name: 'Vercel Inc.',
    contact: 'privacy@vercel.com',
    task: '웹 화면 파일 전송(호스팅)',
    country: '미국 등 Vercel 전송망 지역',
    items: '접속 기록(IP 주소, 브라우저 정보, 접속 시각)',
  },
];

function TermsContent() {
  return (
    <>
      <Section>
        <H>제1조 (목적)</H>
        <p>
          본 약관은 {APP_NAME}(이하 &ldquo;서비스&rdquo;)가 제공하는 호실 임대 관리, 수납·납부 일정 체크, 세금계산서 발행 정보 정리, 입·퇴실/계약 사진 및 중개 기록 관리 기능의 이용과 관련하여 서비스와 이용자 간의 권리·의무 및 책임사항을 정함을 목적으로 합니다.
        </p>
      </Section>

      <Section>
        <H>제2조 (서비스의 성격 및 면책)</H>
        <p>
          서비스는 이용자가 직접 입력한 임대·수납·일정·세무 관련 정보를 정리하고 안내 문구 복사 등을 지원하는 실무 보조 도구입니다. 실제 임대료 청구·수납 확인, 부가세 및 세금계산서 신고·발행 기한 준수, 임대차 계약 및 당사자 간 분쟁에 대한 최종 판단과 책임은 이용자 본인에게 있습니다.
        </p>
      </Section>

      <Section>
        <H>제3조 (계정 및 대리인 권한 관리)</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>이용자는 본인의 계정 정보와 비밀번호를 안전하게 관리해야 하며, 타인에게 계정을 무단 양도·대여할 수 없습니다.</li>
          <li>건물 소유자(owner)는 공동 임대인·담당자 등 대리인에게 실무 작성 권한(staff) 또는 조회 권한(viewer)을 부여하거나 해제할 수 있습니다. 대리인의 입력·수정·조회 행위로 인한 관리 책임은 권한을 부여한 소유자 및 해당 행위자에게 있습니다.</li>
          <li>직무 종료·퇴사 등의 사유가 발생한 경우 건물 소유자는 즉시 대리인 연결을 해제해야 합니다.</li>
        </ul>
      </Section>

      <Section>
        <H>제4조 (이용자의 의무 및 금지행위)</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>이용자는 정당한 권한 없이 타인의 건물·호실·임차인 정보에 접근하거나 이를 외부에 유출·오용해서는 안 됩니다.</li>
          <li>서비스의 정상적인 운영을 방해하거나 비정상적인 방법으로 접근하는 행위를 금지합니다.</li>
          <li>계약서·현장 사진 업로드 시 불필요한 민감정보나 주민등록번호가 노출되지 않도록 주의를 기울여야 합니다.</li>
        </ul>
      </Section>

      <Section>
        <H>제5조 (서비스 변경, 중단 및 회원탈퇴)</H>
        <p>
          서비스는 기능 개선, 점검 또는 운영상 필요에 따라 일부 기능을 변경·중단할 수 있으며, 중요한 변경 사항은 화면 또는 공지를 통해 안내합니다. 이용자는 언제든 마이페이지의 회원탈퇴 기능을 통해 이용계약을 해지할 수 있습니다.
        </p>
      </Section>

      <Section>
        <H>제6조 (임차인 등 입력 정보의 처리 위탁 및 재위탁)</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>이용자가 서비스에 입력하는 임차인·담당자 등 다른 사람의 개인정보는 이용자가 개인정보처리자로서 적법하게 수집·이용할 책임을 지며, 서비스는 이용자로부터 그 처리 업무를 위탁받아 서비스 제공에 필요한 범위에서만 처리합니다.</li>
          <li>
            이용자는 이 약관에 동의함으로써, 서비스가 위탁받은 처리 업무 중 데이터 저장·인증·화면 전송을{' '}
            {PROCESSORS.map((p, i) => (
              <React.Fragment key={p.name}>
                {i > 0 && ', '}
                {p.name}({p.task}, {p.country})
              </React.Fragment>
            ))}
            에 다시 맡기는 것(재위탁)에 동의합니다.
          </li>
          <li>재위탁받는 곳이 바뀌는 경우 서비스는 시행 전에 화면 또는 공지를 통해 알립니다.</li>
        </ul>
      </Section>

      <Section>
        <H>부칙</H>
        <p>
          이 약관은 {LEGAL_DATES.terms.effective}부터 시행합니다. (이전 시행일: {LEGAL_DATES.terms.previous})
        </p>
      </Section>
    </>
  );
}

function PrivacyContent() {
  const officer = BUSINESS_INFO.representative;
  const officerEmail = BUSINESS_INFO.email;
  return (
    <>
      <p>
        {APP_NAME}(이하 &ldquo;서비스&rdquo;)는 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 관련 고충을 원활하게 처리할 수 있도록 다음과 같이 개인정보 처리방침을 둡니다.
      </p>

      <Section>
        <H>1. 개인정보의 처리 목적</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>회원 식별, 로그인 유지, 비밀번호 재설정 및 계정 보안 관리</li>
          <li>호실별 임대료·관리비 수납 현황 관리, 연체·선청구 일정 확인, 세금계산서 발행 정보 정리 및 안내 문구 생성</li>
          <li>계약서·현장 점검 사진 및 중개 매물 이력 보관, 소유자가 지정한 대리인과의 업무 협업 지원</li>
          <li>부정 이용 방지, 오류 개선 및 이용자 문의 대응</li>
        </ul>
      </Section>

      <Section>
        <H>2. 처리하는 개인정보 항목</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>
            <strong>회원 및 프로필 정보:</strong> 이메일 주소, 비밀번호(인증 처리), 표시 이름(선택), 연락처(선택)
          </li>
          <li>
            <strong>소셜 로그인(구글·네이버·카카오) 이용 시:</strong> 해당 서비스가 제공하는 이메일 주소 등 계정 식별 정보
          </li>
          <li>
            <strong>임대 관리 입력 정보:</strong> 건물명·주소, 호실 정보, 임차인/담당자 성명, 상호명, 사업자등록번호, 연락처 및 메모, 세금계산서 수신 이메일, 임대차 계약·수납·중개 기록, 계약서·입퇴실·수리 사진
          </li>
          <li>
            <strong>서비스 이용 과정에서 생성되는 정보:</strong> 접속·인증 기록, 대리인 연결 정보
          </li>
          <li>
            <strong>기능 이용 기록:</strong> 앱 열기, 호실 등록, 입금 기록 등 사용한 기능의 이름과 사용 시각을 계정 식별값과 함께 기록합니다. 금액, 임차인 정보, 문자 내용은 이 기록에 담지 않습니다.
          </li>
          <li>
            서비스는 <strong>주민등록번호를 수집하지 않으며</strong> 입력란도 두지 않습니다. 계약서 사진에 주민등록번호가 보이면 가린 뒤 올려 주세요.
          </li>
        </ul>
      </Section>

      <Section>
        <H>3. 개인정보의 처리 및 보유 기간</H>
        <p>
          수집·입력된 정보는 서비스 이용 기간 동안 보관되며, 이용자가 해당 기록을 삭제하거나 회원탈퇴를 진행할 때 지체 없이 삭제·파기합니다. 다만 관련 법령에 따라 보존이 필요한 경우 또는 시스템 백업·보안 로그에 일시적으로 남은 기록은 법령 또는 내부 정책이 정한 기간 경과 후 파기합니다.
        </p>
      </Section>

      <Section>
        <H>4. 개인정보의 파기 절차 및 방법</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>파기 절차: 보유 기간이 끝나거나 삭제·탈퇴 요청이 있으면 해당 정보를 지체 없이 파기합니다.</li>
          <li>파기 방법: 전자 파일 형태의 정보는 되살릴 수 없는 방법으로 삭제하며, 종이 문서로는 보관하지 않습니다.</li>
        </ul>
      </Section>

      <Section>
        <H>5. 개인정보의 제3자 제공</H>
        <p>
          서비스는 원칙적으로 이용자 또는 임차인 정보를 외부에 판매·제공하지 않으며, 건물 소유자가 직접 지정한 대리인(staff/viewer)에게 해당 건물 범위 내 열람·처리 권한이 부여됩니다.
        </p>
      </Section>

      <Section>
        <H>6. 개인정보 처리위탁</H>
        <p>서비스는 원활한 운영을 위해 다음과 같이 개인정보 처리 업무를 맡기고 있습니다.</p>
        <ul className="list-disc pl-5 space-y-1">
          {PROCESSORS.map((p) => (
            <li key={p.name}>
              <strong>{p.name}:</strong> {p.task}
            </li>
          ))}
        </ul>
        <p>
          임대인(이용자)이 입력한 임차인 정보는 임대인이 서비스에 맡긴 처리 업무이며, 위 업체에 다시 맡기는 것(재위탁)은 이용약관 제6조에 따라 임대인의 동의를 받습니다.
        </p>
      </Section>

      <Section>
        <H>7. 개인정보의 국외 이전</H>
        <p>
          서비스는 이용 계약의 이행을 위해 아래와 같이 개인정보를 국외에 맡겨 보관·처리합니다(「개인정보 보호법」 제28조의8제1항제3호).
        </p>
        {PROCESSORS.map((p) => (
          <ul key={p.name} className="list-disc pl-5 space-y-1 rounded-xl border border-slate-200 p-3 pl-7">
            <li><strong>이전받는 자(연락처):</strong> {p.name} ({p.contact})</li>
            <li><strong>이전되는 국가:</strong> {p.country}</li>
            <li><strong>이전되는 항목:</strong> {p.items}</li>
            <li><strong>이전 시기 및 방법:</strong> 서비스 이용 시 암호화된 네트워크(HTTPS)를 통해 수시로 전송</li>
            <li><strong>이용 목적 및 보유 기간:</strong> {p.task} / 회원탈퇴 또는 위탁 계약 종료 시까지</li>
          </ul>
        ))}
        <p>
          <strong>거부 방법 및 효과:</strong> 국외 이전을 원하지 않으면 회원가입을 하지 않거나 회원탈퇴를 할 수 있습니다. 다만 위 업체가 서비스의 저장·인증·화면 전송을 맡고 있어, 거부하는 경우 서비스를 이용할 수 없습니다.
        </p>
      </Section>

      <Section>
        <H>8. 정보주체의 권리·의무 및 행사 방법</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>이용자는 언제든 개인정보 열람·정정·삭제·처리정지를 요구할 수 있으며, 앱 안에서 내 정보를 직접 수정·삭제하거나 회원탈퇴할 수 있습니다.</li>
          <li>임대인이 입력한 임차인 등의 정보에 관한 요구는 해당 임대인에게 하거나 아래 보호책임자에게 연락하면 임대인에게 전달합니다.</li>
          <li>법정대리인이나 위임을 받은 사람을 통해서도 권리를 행사할 수 있습니다.</li>
        </ul>
      </Section>

      <Section>
        <H>9. 개인정보의 안전성 확보 조치</H>
        <p>
          서비스는 계정 단위 접근제어(RLS), 암호화된 통신(HTTPS), 유휴 시간 자동 로그아웃 등 기술적·관리적 보호조치를 적용하고 있으며, 계약서 사진 등에 주민등록번호가 포함되지 않도록 마스킹 후 업로드를 권장합니다.
        </p>
      </Section>

      <Section>
        <H>10. 개인정보를 자동으로 수집하는 장치의 설치·운영 및 거부</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>서비스는 광고·방문 분석용 쿠키를 사용하지 않습니다.</li>
          <li>로그인 유지와 화면 설정(테마, 보기 방식, 알림 설정, 마지막 활동 시각, 읽은 업데이트 소식, 소셜 로그인 진행 상태)을 위해 브라우저 저장소(localStorage)를 사용합니다.</li>
          <li>앱 열기 기록을 하루 한 번만 남기기 위해, 마지막으로 기록한 날짜를 브라우저 저장소(localStorage)에 계정별로 저장합니다.</li>
          <li>거부 방법: 브라우저 설정에서 이 사이트의 저장 데이터를 지울 수 있습니다. 이 경우 로그인이 풀리고 화면 설정이 초기화됩니다.</li>
        </ul>
      </Section>

      <Section>
        <H>11. 개인정보 보호책임자</H>
        <ul className="list-disc pl-5 space-y-1">
          <li>성명: {officer || '(확인 후 기재)'} (대표자)</li>
          <li>연락처: {officerEmail || '(확인 후 기재)'}</li>
        </ul>
        <p>개인정보 처리와 관련한 문의·불만·피해 구제는 위 연락처로 접수할 수 있습니다.</p>
      </Section>

      <Section>
        <H>12. 개인정보 처리방침의 변경</H>
        <p>
          이 개인정보 처리방침은 {LEGAL_DATES.privacy.effective}부터 적용되며, 내용이 바뀌는 경우 시행 전에 화면 또는 공지를 통해 알립니다. (이전 시행일: {LEGAL_DATES.privacy.previous})
        </p>
      </Section>
    </>
  );
}

export default function LegalContent({ tab }) {
  return tab === 'privacy' ? <PrivacyContent /> : <TermsContent />;
}
