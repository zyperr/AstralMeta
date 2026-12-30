import { type PasswordStrength, passwordProblem, passwordRules, passwordStrength } from "../utils/registro.flow";
import { FieldMessage } from "./Notice";

const STRENGTH: Record<PasswordStrength, { label: string; filled: number; bar: string }> = {
  debil: { label: "Débil", filled: 1, bar: "bg-error" },
  aceptable: { label: "Aceptable", filled: 2, bar: "bg-brass" },
  fuerte: { label: "Fuerte", filled: 3, bar: "bg-brass" },
};

interface PasswordRulesProps {
  /** Lo enlaza el campo con aria-describedby. */
  id: string;
  password: string;
  /** Marca en rojo los requisitos que faltan (después de intentar enviar). */
  showProblems?: boolean;
}

/** Ayuda de una contraseña nueva: seguridad estimada y requisitos, que se marcan al escribir. */
export function PasswordRules({ id, password, showProblems = false }: PasswordRulesProps) {
  const strength = passwordStrength(password);
  const level = strength && STRENGTH[strength];
  const rules = passwordRules(password);
  // Con los cuatro requisitos cumplidos solo puede fallar el máximo de 72 bytes.
  const tooLong = rules.every((rule) => rule.ok) ? passwordProblem(password) : null;

  return (
    <div id={id} className="mt-1 flex flex-col gap-2.5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid flex-1 grid-cols-3 gap-1.5">
          {[1, 2, 3].map((step) => (
            <span key={step} className={`h-1 ${level && step <= level.filled ? level.bar : "bg-line-strong"}`} />
          ))}
        </span>
        <p aria-live="polite" className="text-[13px] font-medium text-soft">
          Seguridad: <span className="text-ivory">{level ? level.label : "sin datos"}</span>
        </p>
      </div>
      <ul className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
        {rules.map((rule) => (
          <li key={rule.id}>
            <FieldMessage tone={rule.ok ? "ok" : showProblems ? "error" : "info"}>
              {rule.label}
              <span className="sr-only">{rule.ok ? " (cumplido)" : " (falta)"}</span>
            </FieldMessage>
          </li>
        ))}
      </ul>
      {tooLong && <FieldMessage tone="error">{tooLong}</FieldMessage>}
    </div>
  );
}
