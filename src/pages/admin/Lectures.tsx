import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { ApiError } from '../../lib/api'
import { date, useData, type Client } from './consoleApi'
import { Loading } from './Dashboard'
import { Modal } from './Operations'
import { connectPreview, previewUrl, type Lecture, type LectureDetail, type PreviewState } from './lecturePreview'

type Status = Lecture['status']
type Deploy = {
  enabled: boolean
  waiting: boolean
  error: string | null
  startedAt: string | null
  runStatus: string | null
  runUrl: string | null
}
const tabs: [Status, string][] = [
  ['PENDING', '미승인'],
  ['APPROVED', '승인'],
  ['REJECTED', '반려'],
]
const kinds: Record<Lecture['kind'], string> = { concept: '개념', problem: '문제 읽기', solution: '해설' }
/** 앱이 도는 기기의 화면 크기(CSS 픽셀). 휴대폰은 iPhone 14 크기다 */
const devices = [
  { name: '태블릿 가로', width: 1180, height: 820 },
  { name: '태블릿 세로', width: 820, height: 1180 },
  { name: '휴대폰', width: 390, height: 844 },
]
const minutes = (ms: number) => Math.floor(ms / 60000) + '분 ' + Math.floor((ms % 60000) / 1000) + '초'

/** 만들어진 강의를 앱과 같은 화면으로 보고 승인하거나 반려한다. 승인하면 서버가 배포를 실행한다. */
export default function Lectures({ request, revision, onChange }: { request: Client; revision: number; onChange: () => void }) {
  const [status, setStatus] = useState<Status>('PENDING')
  const [page, setPage] = useState(0)
  const [opened, open] = useState<string>()
  const list = useData<{ items: Lecture[]; more: boolean; stale: boolean }>(request, `lectures?status=${status}&page=${page}`, revision)
  const deploy = useData<Deploy>(request, 'lectures/deploy', revision, 15000)
  function decided() {
    open(undefined)
    list.reload()
    deploy.reload()
    onChange()
  }
  return (
    <>
      <div className="row">
        <div className="period">
          {tabs.map(([key, label]) => (
            <button
              key={key}
              aria-pressed={status === key}
              onClick={() => {
                setStatus(key)
                setPage(0)
              }}
            >
              {label}
            </button>
          ))}
        </div>
        {deploy.data && <DeployStatus {...deploy.data} />}
      </div>
      {list.data?.stale && <p role="alert">새로 만든 강의 목록을 읽지 못했습니다. 일부가 빠졌을 수 있습니다.</p>}
      {!list.data ? (
        <Loading {...list} />
      ) : (
        <div className="box">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>강의</th>
                  <th>종류</th>
                  <th>길이</th>
                  <th>자동 음성 검사</th>
                  <th>만든 때</th>
                  <th>{status === 'PENDING' ? '' : '처리'}</th>
                </tr>
              </thead>
              <tbody>
                {list.data.items.map((x) => (
                  <tr key={x.id} onClick={() => open(x.id)}>
                    <td>
                      <button className="lecture-title">{x.title}</button>
                      <small>{x.contentId}</small>
                    </td>
                    <td>{kinds[x.kind]}</td>
                    <td>{minutes(x.lengthMs)}</td>
                    <td>{x.checkOk ? '통과' : <b className="warn">확인 필요</b>}</td>
                    <td>{date(x.createdAt)}</td>
                    <td>
                      {status !== 'PENDING' && date(x.decidedAt)}
                      {x.reason && <small>{x.reason}</small>}
                      {x.replaced && <small>더 새로 만든 강의가 있음</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!list.data.items.length && (
            <p className="quiet">{status === 'PENDING' ? '확인할 강의가 없습니다.' : '강의가 없습니다.'}</p>
          )}
          {(page > 0 || list.data.more) && (
            <div className="pager">
              <button className="btn" disabled={!page} onClick={() => setPage(page - 1)}>
                이전
              </button>
              {page + 1}쪽
              <button className="btn" disabled={!list.data.more} onClick={() => setPage(page + 1)}>
                다음
              </button>
            </div>
          )}
        </div>
      )}
      {opened && <Review key={opened} id={opened} request={request} close={() => open(undefined)} decided={decided} />}
    </>
  )
}

function DeployStatus(d: Deploy) {
  let text = ''
  if (d.waiting && !d.enabled) text = '승인은 저장했지만 배포 토큰이 서버에 없어 배포하지 못합니다.'
  else if (d.waiting && d.error) text = `배포를 실행하지 못했습니다 (${d.error}). 10분마다 다시 시도합니다.`
  else if (d.waiting) text = '승인한 내용을 모아 곧 배포합니다.'
  else if (d.runStatus === 'running') text = '개발 서버에 배포하는 중입니다.'
  else if (d.runStatus === 'success') text = '마지막 배포 완료 · ' + date(d.startedAt)
  else if (d.runStatus) text = '마지막 배포가 끝까지 되지 않았습니다 · ' + date(d.startedAt)
  if (!text) return null
  return (
    <span className="caption" role="status">
      {text}{' '}
      {d.runUrl && (
        <a href={d.runUrl} target="_blank" rel="noreferrer" className="underline">
          배포 기록
        </a>
      )}
    </span>
  )
}

function Review({
  id,
  request,
  close,
  decided,
}: {
  id: string
  request: Client
  close: () => void
  decided: () => void
}) {
  const q = useData<LectureDetail>(request, 'lectures/' + id)
  const url = previewUrl()
  const frame = useRef<HTMLIFrameElement>(null)
  const [preview, setPreview] = useState<PreviewState>('loading')
  const [device, setDevice] = useState(devices[0])
  const [opened, reopen] = useState(0)
  const [reason, setReason] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const lecture = q.data
  useEffect(() => {
    if (!lecture || !frame.current || !url) return
    return connectPreview(frame.current, url, lecture, setPreview)
    // url은 빌드 때 정해져 바뀌지 않는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lecture, opened])

  function show(next: (typeof devices)[number]) {
    setDevice(next)
    // 앱은 크기가 바뀌면 보던 자리에서 다시 그린다. 앞 크기에서 못 그려 멈췄으면 새로 연다
    if (typeof preview === 'object') {
      setPreview('loading')
      reopen(opened + 1)
    }
  }
  async function decide(status: Status) {
    setPending(true)
    setError('')
    try {
      await request('lectures/' + id + '/decision', {
        requestId: crypto.randomUUID(),
        status,
        reason: status === 'REJECTED' ? reason : null,
      })
      decided()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : '처리하지 못했습니다. 다시 시도해 주세요.')
      setPending(false)
    }
  }
  if (!lecture)
    return (
      <Modal title="강의 확인" close={close}>
        <Loading {...q} />
      </Modal>
    )
  const { review, script, clips } = lecture
  const captions = new Map(script.beats?.map((b) => [b.id, b.caption || b.say || '']))
  return (
    <Modal title={review.title} close={close} wide>
      <p>
        {kinds[review.kind]} · {review.contentId} · {minutes(review.lengthMs)} · {date(review.createdAt)}
      </p>
      {!review.checkOk && <p className="warn">자동 음성 검사에서 확인이 필요하다고 나온 강의입니다. 소리를 끝까지 들어 주세요.</p>}
      {review.replaced && <p className="warn">같은 강의를 더 새로 만든 것이 있습니다.</p>}
      {url ? (
        <>
          <div className="period" role="group" aria-label="기기 크기">
            {devices.map((d) => (
              <button key={d.name} aria-pressed={d === device} onClick={() => show(d)}>
                {d.name}
              </button>
            ))}
          </div>
          <div className="lecture-frame" style={{ '--w': device.width, '--h': device.height } as CSSProperties}>
            <iframe
              key={opened}
              ref={frame}
              src={url.href}
              title="앱 화면 미리보기"
              allow="autoplay; fullscreen"
              sandbox="allow-scripts allow-same-origin"
            />
          </div>
        </>
      ) : (
        <div className="lecture-frame empty quiet">앱 화면 미리보기가 아직 연결되지 않았습니다. 아래에서 음성과 자막만 확인할 수 있습니다.</div>
      )}
      {url && preview !== 'shown' && (
        <p role="status">{preview === 'loading' ? '앱 화면을 불러오는 중…' : '앱 화면에서 열지 못했습니다: ' + preview.error}</p>
      )}
      <details>
        <summary>조각별 음성과 자막</summary>
        {clips.map((c, i) => (
          <div className="rank" key={c.id || i}>
            <span>{captions.get(c.id) || c.id}</span>
            <audio controls preload="none" src={c.url} />
          </div>
        ))}
      </details>
      <div className="controls">
        <label className="grow">
          반려 사유 (고칠 내용)
          <input value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </label>
        <button
          className="btn"
          disabled={pending || !reason.trim() || review.status === 'REJECTED'}
          onClick={() => void decide('REJECTED')}
        >
          {review.status === 'APPROVED' ? '승인 취소' : '반려'}
        </button>
        <button
          className="btn primary"
          disabled={pending || preview !== 'shown' || review.status === 'APPROVED'}
          onClick={() => void decide('APPROVED')}
        >
          {review.status === 'APPROVED' ? '승인함' : '승인하고 배포'}
        </button>
      </div>
      {preview !== 'shown' && review.status !== 'APPROVED' && <p>앱 화면이 열려야 승인할 수 있습니다.</p>}
      {error && (
        <p role="alert" className="warn">
          {error}
        </p>
      )}
    </Modal>
  )
}
