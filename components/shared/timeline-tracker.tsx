import { Check, Clock, CircleDot, AlertCircle, type LucideIcon } from "lucide-react"

export interface TimelineStep {
  label: string
  date?: string
  done: boolean
  current?: boolean
  detail?: string
  error?: boolean
  icon?: LucideIcon
}

interface TimelineTrackerProps {
  steps: TimelineStep[]
  orientation?: "vertical" | "horizontal"
  className?: string
}

export function TimelineTracker({
  steps,
  orientation = "vertical",
  className = "",
}: TimelineTrackerProps) {
  if (orientation === "horizontal") {
    return (
      <div className={`flex w-full items-center justify-between gap-2 ${className}`}>
        {steps.map((step, i) => {
          const isLast = i === steps.length - 1
          return (
            <div key={step.label} className="flex flex-1 items-center">
              <div className="flex flex-col items-center gap-1">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-colors ${
                    step.done
                      ? "bg-primary text-primary-foreground"
                      : step.current
                      ? "border-2 border-primary bg-card text-foreground"
                      : "border border-border bg-secondary text-muted-foreground"
                  }`}
                >
                  {step.done ? <Check className="h-4 w-4" strokeWidth={2.5} /> : i + 1}
                </span>
                <span className="text-[11px] font-medium text-center text-muted-foreground line-clamp-1">
                  {step.label}
                </span>
              </div>
              {!isLast && (
                <div
                  className={`mx-2 h-0.5 flex-1 ${step.done ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>
          )
        })}
      </div>
    )
  }

  return (
    <ol className={`flex flex-col ${className}`}>
      {steps.map((step, i) => {
        const isLast = i === steps.length - 1
        const StepIcon = step.icon

        return (
          <li key={step.label} className="flex gap-3">
            {/* Indicator Column */}
            <div className="flex flex-col items-center">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full transition-colors ${
                  step.done
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : step.current
                    ? "border-2 border-primary bg-card text-primary"
                    : step.error
                    ? "bg-destructive/10 text-destructive border border-destructive/30"
                    : "border border-dashed border-border bg-card text-muted-foreground"
                }`}
              >
                {StepIcon ? (
                  <StepIcon className="h-3.5 w-3.5" strokeWidth={2} />
                ) : step.done ? (
                  <Check className="h-4 w-4" strokeWidth={2.5} />
                ) : step.current ? (
                  <CircleDot className="h-4 w-4" strokeWidth={2.5} />
                ) : step.error ? (
                  <AlertCircle className="h-3.5 w-3.5" strokeWidth={2} />
                ) : (
                  <Clock className="h-3.5 w-3.5" strokeWidth={2} />
                )}
              </span>

              {!isLast && (
                <span
                  className={`my-1 w-px flex-1 min-h-6 ${step.done ? "bg-primary" : "bg-border"}`}
                />
              )}
            </div>

            {/* Content Column */}
            <div className={`flex flex-1 flex-col justify-center ${isLast ? "" : "pb-4"}`}>
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-sm ${
                    step.done || step.current
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {step.label}
                </span>
                {step.date && <span className="text-xs text-muted-foreground">{step.date}</span>}
              </div>

              {step.detail && (
                <p className="mt-0.5 text-xs text-muted-foreground/80 leading-relaxed">
                  {step.detail}
                </p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}
