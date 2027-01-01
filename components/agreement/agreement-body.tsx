import type { AgreementBlock, AgreementRun } from "@/lib/agreement/types"
import { asTyped, titleWords } from "@/lib/ui/title-words"

function Runs({ runs }: { runs: AgreementRun[] }) {
  return (
    <>
      {runs.map((run, index) =>
        run.bold ? (
          <strong key={index}>{run.text}</strong>
        ) : (
          <span key={index}>{run.text}</span>
        )
      )}
    </>
  )
}

/** Full agreement text on the page — no scroll box, no HTML injection (CP-12). */
export function AgreementBody({ blocks }: { blocks: AgreementBlock[] }) {
  return (
    <div className="space-y-4 text-base leading-relaxed text-foreground">
      {blocks.map((block, index) => {
        if (block.type === "heading") {
          return (
            <h2 key={index} className="pt-2 text-lg font-semibold tracking-tight">
              {titleWords(asTyped(block.text))}
            </h2>
          )
        }
        if (block.type === "paragraph") {
          return (
            <p key={index}>
              <Runs runs={block.runs} />
            </p>
          )
        }
        return (
          <ul key={index} className="list-disc space-y-2 pl-5">
            {block.items.map((item, itemIndex) => (
              <li key={itemIndex}>
                <Runs runs={item} />
              </li>
            ))}
          </ul>
        )
      })}
    </div>
  )
}
