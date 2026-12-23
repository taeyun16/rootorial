import { useId, type ReactNode } from "react";

type InteractiveLabProps = {
  kicker: string;
  title: string;
  description: string;
  preview?: ReactNode;
  actions?: ReactNode;
  resetAction?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function InteractiveLab({
  kicker,
  title,
  description,
  actions,
  preview,
  resetAction,
  children,
  className,
}: InteractiveLabProps) {
  const titleId = useId();
  return (
    <section className={["interactive-lab", className].filter(Boolean).join(" ")} aria-labelledby={titleId}>
      <header className="interactive-lab-header">
        <div>
          <p>{kicker}</p>
          <h3 id={titleId}>{title}</h3>
          <span>{description}</span>
        </div>
        {preview && <div className="lab-preview" aria-hidden="true">{preview}</div>}
        {actions ? <div className="interactive-lab-actions">{actions}</div> : null}
      </header>
      {children}
      {resetAction && <footer className="interactive-lab-actions lab-reset">{resetAction}</footer>}
    </section>
  );
}
