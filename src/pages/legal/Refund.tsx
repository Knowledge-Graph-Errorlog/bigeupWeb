import { won } from '../../data/products'
import { refundSummary, upgradeSummary, topupNotice, catalog } from '../../data/sales'
import { Link } from 'react-router'
import LegalPage, { Article, Items } from '../../components/LegalPage'
import { COMPANY, SHOW_AI_TOPUP, USE_PERIOD, contactText } from '../../data/company'

// 환불·배송 정책. 토스페이먼츠 카드사 심사: 환불과 배송(무형 상품은 제공 방법·제공 기간) 정책이 자세히 보여야 한다.
export default function Refund() {
  return (
    <LegalPage title="환불·배송 정책" current="/refund">
      <Article title="1. 배송(제공) 안내와 이용 기간">
        <p>
          {COMPANY.service} 교재(기출비급패스 3권, 과목별 단권)는 태블릿 앱에서 이용하는 디지털 콘텐츠입니다.
        </p>
        <Items>
          <li>
            <strong className="text-ink">실물 배송이 없습니다.</strong> 택배로 보내는 책이나 상품이 없고, 배송비도 없습니다.
          </li>
          <li>
            <strong className="text-ink">결제가 끝나면 바로 제공됩니다.</strong> 결제한 계정에 교재가 즉시 열립니다.
          </li>
          <li>
            태블릿(iPad, 갤럭시 탭)에 {COMPANY.service} 앱을 설치하고, 결제한 계정으로 로그인하면 이용할 수 있습니다.
          </li>
          <li>
            <strong className="text-ink">이용 기간은 {USE_PERIOD}입니다.</strong>
          </li>
          <li>결제했는데 교재가 열리지 않으면 고객센터({contactText()})로 알려 주세요. 확인해서 바로 열어 드립니다.</li>
        </Items>
      </Article>

      <Article title="2. 정식 열람과 전액 환불">
        <p>{refundSummary}</p>
        <Items>
          <li>구매한 교재의 전체 내용을 처음 열어 본 때부터 정식 열람으로 봅니다. 무료 미리보기, 이벤트 체험, 오류로 전체 내용을 열지 못한 경우는 제외합니다.</li>
          <li>단권은 해당 교재를 열기 전, 수학패스는 포함된 교재 중 한 권도 열기 전이면 실결제액 전부를 환불합니다.</li>
          <li>정식 열람 후에는 단순 변심에 따른 청약철회가 제한될 수 있습니다. 중도해지 가능 여부는 별도로 확인합니다.</li>
        </Items>
      </Article>

      <Article title="3. 수학패스 전환과 취소">
        <p>수학패스에는 구매 당시 안내한 세 권만 포함됩니다. 이후 출시되는 교재는 포함되지 않습니다.</p>
        <Items>
          <li>이용 기간 중 전환할 수 있습니다. {upgradeSummary}</li>
          <li>차액이 양수이면 차액만 결제하고, 기존 단권에서 지급받은 기본 질문권 합계가 패스 기본 수량에 못 미치면 부족한 만큼 받습니다. 이용 종료일과 공부 기록, 남은 질문권은 유지됩니다.</li>
          <li>추가된 교재를 한 권도 정식 열람하지 않았다면 기존 단권 열람 여부와 관계없이 전환을 취소할 수 있습니다. 단권은 복구하고 전환 실결제액만 환불합니다. 무료 전환의 환불금은 없습니다.</li>
        </Items>
      </Article>

      <Article title="4. 중도해지">
        <p>법령상 중도해지가 가능한 경우 이용 기간 중 언제든 신청할 수 있습니다. 별도 법정 산정 기준이 없으면 실결제액에서 아래 이용금액만 공제합니다.</p>
        <p>이용금액 = 실결제액 × 유료 이용일수 ÷ 전체 이용 가능 일수 (원 미만 버림)</p>
        <p>첫 정식 열람일부터 해지 신청일까지 계산합니다. 패스 전환 후 전체 해지는 단권과 전환 결제분을 따로 정산합니다. 전환분은 추가 교재를 처음 정식 열람한 날부터 계산합니다.</p>
      </Article>

      <Article title="5. AI 질문권">
        {SHOW_AI_TOPUP && <p>추가 구매 기준 가격은 {catalog.topups.map(t => t.amount + '개 ' + won(t.price)).join(' · ')}입니다. {topupNotice}</p>}
        <p>별도 구매한 질문권은 교재를 해지해도 유지되며, 교재 이용권이 없어도 남은 수량만큼 환불을 신청할 수 있습니다.</p>
        <p>구매 건별 환불액 = 실결제액 × 미사용 수량 ÷ 구매 수량</p>
        <p>Apple App Store 결제는 Apple의 환불 정책과 절차가 우선합니다. 위 산정 방식은 스토어에서 허용하는 범위에서 적용합니다.</p>
        <p>무상 질문권은 현금으로 환불하지 않으며 사용분도 따로 공제하지 않습니다. 교재나 전환을 취소하면 해당 결제로 받은 이용권과 남은 기본 질문권만 회수합니다.</p>
      </Article>

      <Article title="6. 회사 사정으로 이용하지 못한 경우">
        <Items>
          <li>결제 오류, 중복 결제, 서비스 장애처럼 회사의 잘못으로 이용하지 못했다면 위 조건과 상관없이 환불합니다.</li>
          <li>콘텐츠가 상품 설명과 다르거나 계약 내용과 다르게 제공된 경우, 그 사실을 안 날부터 30일 안에(제공받은 날부터 3개월 안에) 환불을 요청할 수 있습니다.</li>
        </Items>
      </Article>

      <Article title="7. 미성년자 결제">
        <p>
          만 19세 미만 미성년자가 법정대리인(보호자)의 동의 없이 결제한 경우, 본인 또는 법정대리인이 결제를 취소할 수 있습니다.
          다만 법정대리인이 허락한 용돈 범위 안의 결제 등 법에서 정한 경우에는 취소가 제한될 수 있습니다.
        </p>
      </Article>

      <Article title="8. 환불 요청과 처리">
        <Items>
          <li>앱 설정의 고객센터 또는 고객센터({contactText()})로 결제한 계정과 주문 내용을 알려 주세요.</li>
          <li>교재 환불은 원래 결제 수단으로 진행합니다. 결제대행사의 취소 기한이 지나 취소할 수 없는 경우에는 고객센터 확인 후 계좌로 환불합니다.</li>
          <li>별도 구매한 AI 질문권과 기존 공부 기록은 교재 환불로 사라지지 않습니다.</li>
        </Items>
      </Article>

      <p className="text-sm text-ink-soft">
        그 밖의 내용은 <Link to="/terms" className="underline">이용약관</Link>을 따릅니다.
      </p>
    </LegalPage>
  )
}
