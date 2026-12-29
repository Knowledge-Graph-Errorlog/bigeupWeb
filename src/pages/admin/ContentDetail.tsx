import { useState } from 'react'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type { Report } from '../../lib/admin/types'
import { useData, type Client } from './consoleApi'
import { Modal } from './Operations'
import { Loading } from './Dashboard'

type Content = { edition: string; title: string; body: string; answer: string; solution: string; figures: string[] }
function MathText({ text }: { text: string }) {
  return (
    <div className="formula">
      {text
        .split(/(\$[^$\n]+\$)/g)
        .map((part, i) =>
          i % 2 ? (
            <span
              key={i}
              dangerouslySetInnerHTML={{
                __html: katex.renderToString(part.slice(1, -1), {
                  throwOnError: false,
                  trust: false,
                  maxExpand: 500,
                  maxSize: 10,
                }),
              }}
            />
          ) : (
            part
          ),
        )}
    </div>
  )
}
export default function ContentDetail({
  request,
  report,
  close,
  resolve,
}: {
  request: Client
  report: Report
  close: () => void
  resolve: () => void
}) {
  const [latest, change] = useState(false)
  const q = useData<Content>(request, 'reports/' + report.id + '/content?latest=' + latest)
  const c = q.data
  return (
    <Modal title={report.targetId} close={close}>
      <p>{report.text || report.reasons.join(', ')}</p>
      <div className="period">
        <button aria-pressed={!latest} onClick={() => change(false)}>
          신고 당시 판
        </button>
        <button aria-pressed={latest} onClick={() => change(true)}>
          현재 판
        </button>
      </div>
      {c ? (
        <>
          <h3>
            {c.title} · {c.edition}
          </h3>
          <MathText text={c.body} />
          {c.figures.map((src, i) => (
            <img key={i} src={src} alt={'자료 그림 ' + (i + 1)} className="max-h-72 my-3" />
          ))}
          {c.answer && (
            <>
              <h3>정답</h3>
              <MathText text={c.answer} />
            </>
          )}
          {c.solution && (
            <>
              <h3>해설</h3>
              <MathText text={c.solution} />
            </>
          )}
        </>
      ) : (
        <Loading {...q} />
      )}
      <button className="btn primary" onClick={resolve}>
        {report.done ? '미처리로 되돌리기' : '처리 완료'}
      </button>
    </Modal>
  )
}
